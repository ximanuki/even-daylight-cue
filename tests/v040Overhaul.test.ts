import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ImageRawDataUpdateResult,
  OsEventTypeList,
  type EvenAppBridge,
  type EvenHubEvent,
} from "@evenrealities/even_hub_sdk";
import {
  createInactiveBreathe60,
  startBreathe60,
  stopBreathe60,
  togglePauseBreathe60,
} from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import {
  createInitialCheckInStore,
  createInitialFocusTimer,
  cycleTimerPreset,
  pauseTimer,
  reconcileTimer,
  resetTimer,
  startOrResumeTimer,
} from "../src/focusCheckin";
import { EvenHudController } from "../src/hudController";
import { buildHudRenderFrame, MENU_IDS } from "../src/hudFormatter";
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { createInitialPostureCueState } from "../src/postureCue";
import type { Breathe60State, FocusTimerState, HudOverlayMode, HudPage } from "../src/types";

const MEETING_WORD_RE = /会議|会议|회의|meeting|Sitzung|r[eé]union|reuni[oó]n|riunione/i;

function createBaseFrameInput(nowMs: number, language: "ja" | "en" = "ja") {
  return {
    nowMs,
    language,
    location: presetToLocation(findCityPreset("tokyo")),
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
    fetchedAtMs: nowMs,
    isOffline: false,
    statusBanner: "",
  };
}

describe("v0.4.0 Q1 Option A: Flat 4-Page Circular Architecture & Context-Sensitive Long-Press", () => {
  it("renders 1/4..4/4 root headers, context-sensitive Focus & Breathing footers, and Page 4 menu/back links", () => {
    const t0 = Date.UTC(2026, 11, 8, 1, 15, 0);

    // 1/4 Condition
    const p1Ja = buildHudRenderFrame({ ...createBaseFrameInput(t0, "ja"), page: 0, overlay: "none" });
    expect(p1Ja.header).toContain("1/4");
    expect(p1Ja.footer).toContain("[長押し]更新");
    expect(p1Ja.footer).toContain("[2回]終了");

    // 2/4 Focus Idle vs Running vs Paused vs Break
    const idleTimer = createInitialFocusTimer(25);
    const p2Idle = buildHudRenderFrame({
      ...createBaseFrameInput(t0, "ja"),
      page: 1,
      overlay: "none",
      focusTimer: idleTimer,
    });
    expect(p2Idle.header).toContain("2/4");
    expect(p2Idle.footer).toBe(getStrings("ja").hudFooterP2Idle);
    expect(p2Idle.footer).toContain("長さ変更");

    const runningTimer = startOrResumeTimer(idleTimer, t0);
    const p2Running = buildHudRenderFrame({
      ...createBaseFrameInput(t0 + 5_000, "ja"),
      page: 1,
      overlay: "none",
      focusTimer: runningTimer,
    });
    expect(p2Running.footer).toBe(getStrings("ja").hudFooterP2Running);
    expect(p2Running.footer).toContain("一時停止");
    expect(p2Running.footer).toContain("戻す");

    const pausedTimer = pauseTimer(runningTimer, t0 + 10_000, false);
    const p2Paused = buildHudRenderFrame({
      ...createBaseFrameInput(t0 + 15_000, "ja"),
      page: 1,
      overlay: "none",
      focusTimer: pausedTimer,
    });
    expect(p2Paused.footer).toBe(getStrings("ja").hudFooterP2Paused);
    expect(p2Paused.footer).toContain("再開");
    expect(p2Paused.footer).toContain("戻す");

    // In-break also uses Reset footer (not Preset Cycle)
    const breakTimer = reconcileTimer(runningTimer, t0 + 26 * 60_000).state;
    expect(breakTimer.sessionMode).toBe("break");
    const p2Break = buildHudRenderFrame({
      ...createBaseFrameInput(t0 + 26 * 60_000, "ja"),
      page: 1,
      overlay: "none",
      focusTimer: breakTimer,
    });
    expect(p2Break.footer).toBe(getStrings("ja").hudFooterP2Running);

    // 3/4 Breathing Idle / Running / Paused
    const p3Idle = buildHudRenderFrame({
      ...createBaseFrameInput(t0, "ja"),
      page: 2,
      overlay: "none",
      breathe60: createInactiveBreathe60(),
    });
    expect(p3Idle.header).toContain("3/4");
    expect(p3Idle.footer).toBe(getStrings("ja").hudFooterBreatheIdle);
    expect(p3Idle.textBoxes.find((b) => b.containerName === "br_sub")?.content).toContain("吸う");
    expect(p3Idle.textBoxes.find((b) => b.containerName === "br_sub")?.content).toContain("4秒");
    expect(p3Idle.textBoxes.find((b) => b.containerName === "br_text")?.content).toContain("01:00");

    const p3Run = buildHudRenderFrame({
      ...createBaseFrameInput(t0 + 4_000, "ja"),
      page: 2,
      overlay: "none",
      breathe60: startBreathe60(t0),
    });
    expect(p3Run.footer).toBe(getStrings("ja").hudFooterBreatheRunning);

    const p3Paused = buildHudRenderFrame({
      ...createBaseFrameInput(t0 + 5_000, "ja"),
      page: 2,
      overlay: "none",
      breathe60: togglePauseBreathe60(startBreathe60(t0), t0 + 4_000),
    });
    expect(p3Paused.footer).toBe(getStrings("ja").hudFooterBreathePaused);

    // 4/4 Daily Actions (v0.4.1 TextContainer virtual list with 5 rows)
    const p4Ja = buildHudRenderFrame({ ...createBaseFrameInput(t0, "ja"), page: 3, overlay: "none" });
    expect(p4Ja.header).toContain("4/4");
    expect(p4Ja.listBoxes).toHaveLength(0);
    const p4ActionsBox = p4Ja.textBoxes.find((b) => b.containerName === "p4_actions");
    expect(p4ActionsBox?.isEventCapture).toBe(1);
    expect(p4ActionsBox?.content.split("\n")).toHaveLength(5);
    expect(p4Ja.menuItems.some((m) => m.itemID === MENU_IDS.OPEN_PAGE_1)).toBe(true);
    expect(p4Ja.menuItems.some((m) => m.itemID === MENU_IDS.OPEN_PAGE_3)).toBe(true);
    expect(p1Ja.menuItems.some((m) => m.itemID === MENU_IDS.OPEN_PAGE_4)).toBe(true);

    // All English footers stay compact single-line <= 52 chars
    const en = getStrings("en");
    for (const f of [
      en.hudFooterP1,
      en.hudFooterP2Idle,
      en.hudFooterP2Running,
      en.hudFooterP2Paused,
      en.hudFooterBreatheIdle,
      en.hudFooterBreatheRunning,
      en.hudFooterBreathePaused,
      en.hudFooterP3,
    ]) {
      expect(f).toContain("[2x] Exit");
      expect(f.length).toBeLessThanOrEqual(52);
    }
  });

  it("handles 4-page circular routing, Focus long-press preset cycle vs reset, and Breathing auto-pause on page leave", () => {
    let listener: ((event: EvenHubEvent) => void) | null = null;
    const bridge = {
      onEvenHubEvent: vi.fn((cb: (e: EvenHubEvent) => void) => {
        listener = cb;
        return () => {};
      }),
      onDeviceStatusChanged: vi.fn(() => () => {}),
      onLaunchSource: vi.fn(() => () => {}),
      shutDownPageContainer: vi.fn(async () => true),
      imuControl: vi.fn(async () => true),
      createStartUpPageContainer: vi.fn(async () => 0),
      rebuildPageContainer: vi.fn(async () => true),
      textContainerUpgrade: vi.fn(async () => true),
      updateImageRawData: vi.fn(async () => ImageRawDataUpdateResult.success),
      getAppLocation: vi.fn(async () => null),
    } as unknown as EvenAppBridge;

    let page: HudPage = 0;
    let overlay: HudOverlayMode = "none";
    let timer: FocusTimerState = createInitialFocusTimer(25);
    let breathe: Breathe60State = createInactiveBreathe60();
    let refreshCount = 0;
    const now = Date.UTC(2026, 11, 8, 2, 0, 0);

    const pauseBreatheOnLeave = (nextPage: HudPage) => {
      if (page === 2 && nextPage !== 2 && breathe.status === "running") {
        breathe = togglePauseBreathe60(breathe, now);
      }
    };

    const controller = new EvenHudController({
      onNextPage: () => {
        const next = ((page + 1) % 4) as HudPage;
        pauseBreatheOnLeave(next);
        page = next;
      },
      onPrevPage: () => {
        const prev = ((page + 3) % 4) as HudPage;
        pauseBreatheOnLeave(prev);
        page = prev;
      },
      onTap: () => {
        if (overlay === "none" && page === 1) {
          timer = timer.status === "running" ? pauseTimer(timer, now, false) : startOrResumeTimer(timer, now);
        } else if (overlay === "none" && page === 2) {
          breathe =
            breathe.status === "inactive" || breathe.status === "completed"
              ? startBreathe60(now)
              : togglePauseBreathe60(breathe, now);
        }
      },
      onDoubleTap: () => {
        if (overlay !== "none") overlay = "none";
        else void controller.requestSystemExitConfirm();
      },
      onLongPress: () => {
        if (overlay === "none" && page === 0) {
          refreshCount += 1;
        } else if (overlay === "none" && page === 1) {
          if (timer.status === "idle" && timer.sessionMode === "focus") {
            timer = cycleTimerPreset(timer);
          } else {
            timer = resetTimer(timer);
          }
        } else if (overlay === "none" && page === 2) {
          breathe = stopBreathe60();
        }
      },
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

    // Page 1/4 long-press refreshes weather
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(refreshCount).toBe(1);

    // Swipe down: 0 -> 1 -> 2 -> 3 -> 0
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(1);
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(2);
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(3);
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(0);
    // Reverse swipe: 0 -> 3 -> 2 -> 1
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_TOP_EVENT } as any });
    expect(page).toBe(3);
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_TOP_EVENT } as any });
    expect(page).toBe(2);
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_TOP_EVENT } as any });
    expect(page).toBe(1);

    // Page 2/4 idle: long-press cycles presets 25 -> 50 -> 90 -> 25
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(timer.presetMinutes).toBe(50);
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(timer.presetMinutes).toBe(90);
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(timer.presetMinutes).toBe(25);

    // Page 2/4 running: tap starts, long-press resets to idle (does NOT cycle preset!)
    listener!({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    expect(timer.status).toBe("running");
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(timer.status).toBe("idle");
    expect(timer.presetMinutes).toBe(25);

    // Page 3/4 Breathing: tap starts, swiping away pauses cleanly, long-press resets to inactive
    page = 2;
    listener!({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    expect(breathe.status).toBe("running");
    listener!({ sysEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(3);
    expect(breathe.status).toBe("paused");
    page = 2;
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(breathe.status).toBe("inactive");
  });
});

describe("v0.4.0 Q2 Option A: Zero-Lag Breathing BLE Sync & Single-Source Counters", () => {
  it("uploads updateImageRawData strictly on phase switches (3 PNGs per 14s cycle), zero rebuilds, and zero duplicate counters", async () => {
    const createStartUpPageContainer = vi.fn(async () => 0);
    const rebuildPageContainer = vi.fn(async () => true);
    const textContainerUpgrade = vi.fn(async () => true);
    const updateImageRawData = vi.fn(async () => ImageRawDataUpdateResult.success);

    const bridge = {
      onEvenHubEvent: vi.fn(() => () => {}),
      onDeviceStatusChanged: vi.fn(() => () => {}),
      onLaunchSource: vi.fn(() => () => {}),
      shutDownPageContainer: vi.fn(async () => true),
      imuControl: vi.fn(async () => true),
      createStartUpPageContainer,
      rebuildPageContainer,
      textContainerUpgrade,
      updateImageRawData,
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

    const t0 = Date.UTC(2026, 11, 8, 7, 45, 0);
    const breathe = startBreathe60(t0);

    // Simulate 15 consecutive 1s ticks:
    // t=0..3s -> inhale (1st upload)
    // t=4..7s -> hold (2nd upload)
    // t=8..13s -> exhale (3rd upload)
    // t=14s -> cycle 2 inhale (4th upload)
    const seenRenderKeys: string[] = [];
    for (let sec = 0; sec <= 14; sec++) {
      const nowMs = t0 + sec * 1000;
      const frame = buildHudRenderFrame({
        ...createBaseFrameInput(nowMs, "ja"),
        page: 2,
        overlay: "none",
        breathe60: breathe,
      });

      // Verify single-source counters on every tick
      const brSub = frame.textBoxes.find((b) => b.containerName === "br_sub")?.content ?? "";
      const brText = frame.textBoxes.find((b) => b.containerName === "br_text")?.content ?? "";
      expect(brSub).not.toMatch(/\d{2}:\d{2}/);
      expect(brSub).not.toContain("|");
      expect(brSub).not.toContain("1/4");
      expect(brSub).not.toContain("2/4");
      expect(brText).toMatch(/残り 0[01]:\d{2}/);
      expect(brText).toContain("/4周");

      if (sec === 0) {
        expect(brSub).toContain("4秒");
        expect(brSub).toMatch(/吸う|吸って/);
        expect(brText).toContain("吸う (4秒) · 1/4周");
        expect(brText).toContain("残り 01:00");
      } else if (sec === 4) {
        expect(brSub).toContain("4秒");
        expect(brSub).toMatch(/止める|止めて/);
        expect(brText).toContain("止める (4秒) · 1/4周");
        expect(brText).toContain("残り 00:56");
      } else if (sec === 8) {
        expect(brSub).toContain("6秒");
        expect(brSub).toMatch(/吐く|吐いて/);
        expect(brText).toContain("吐く (6秒) · 1/4周");
        expect(brText).toContain("残り 00:52");
      }

      // Stub produceBytes since Vitest runs in Node without Canvas
      for (const img of frame.imageBoxes) {
        seenRenderKeys.push(img.renderKey);
        img.produceBytes = async () => [137, 80, 78, 71];
      }

      controller.render(frame);
      await new Promise((r) => setTimeout(r, 8));
    }

    // Strictly 1 startup container, ZERO rebuilds during 15 ticks
    expect(createStartUpPageContainer).toHaveBeenCalledTimes(1);
    expect(rebuildPageContainer).toHaveBeenCalledTimes(0);

    // Strictly 4 BLE PNG uploads across 15 ticks (3 PNGs per 14s cycle + next cycle inhale at t=14s)
    expect(updateImageRawData).toHaveBeenCalledTimes(4);
    expect(new Set(seenRenderKeys)).toEqual(
      new Set(["br60:v040:inhale", "br60:v040:hold", "br60:v040:exhale"])
    );

    // Text containers upgraded smoothly on per-second ticks
    expect(textContainerUpgrade.mock.calls.length).toBeGreaterThanOrEqual(24);
  });

  it("renders crisp English single-source breathing labels without duplicates", () => {
    const t0 = Date.UTC(2026, 11, 8, 7, 45, 0);
    const frame = buildHudRenderFrame({
      ...createBaseFrameInput(t0 + 8_000, "en"),
      page: 2,
      overlay: "none",
      breathe60: startBreathe60(t0),
    });
    const brSub = frame.textBoxes.find((b) => b.containerName === "br_sub")?.content ?? "";
    const brText = frame.textBoxes.find((b) => b.containerName === "br_text")?.content ?? "";
    expect(brSub).toBe("→ Exhale 6s");
    expect(brText).toContain("← In 4s · ◎ Hold 4s · [→ Out 6s]");
    expect(brText).toContain("Out (6s) · Cycle 1/4");
    expect(brText).toContain("Left 00:52");
  });
});

describe("v0.4.0 Q3 Option A: Natural Japanese Copy & Zero 'Meeting' Words Across All 8 Languages", () => {
  it("uses 'ひと息ついて、リズムを整える' in JA and avoids 'meeting' framing in all 8 languages", () => {
    const ja = getStrings("ja");
    expect(ja.hudBreatheCalmCue).toBe("ひと息ついて、リズムを整える");

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      const breathingTexts = [
        t.tabBreathe,
        t.cardBreatheTitle,
        t.hudHeaderBreathe60,
        t.hudBreatheCalmCue,
        t.hudBreatheDone,
        t.hudFooterBreatheIdle,
        t.hudFooterBreatheRunning,
        t.hudFooterBreathePaused,
        t.menuPage3,
        t.menuBreathe60,
      ];
      for (const txt of breathingTexts) {
        expect(txt, `Unexpected meeting wording in ${lang}: "${txt}"`).not.toMatch(MEETING_WORD_RE);
      }
    }

    // Verify zero stale meeting copy in SUBMISSION.md & index.html
    const root = path.resolve(import.meta.dirname, "..");
    for (const rel of ["index.html", "SUBMISSION.md"]) {
      const content = fs.readFileSync(path.join(root, rel), "utf8");
      expect(content, `Unexpected meeting wording in ${rel}`).not.toMatch(/before meetings|会議前/i);
    }
  });
});
