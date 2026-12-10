import { describe, expect, it, vi } from "vitest";
import {
  ImageRawDataUpdateResult,
  OsEventTypeList,
  utf8ByteLength,
  validateEvenHubPageContainer,
  type EvenAppBridge,
  type EvenHubEvent,
} from "@evenrealities/even_hub_sdk";
import { createInactiveBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import {
  adjustWaterCups,
  createInitialCheckInStore,
  createInitialFocusTimer,
  decrementCaffeineCup,
  getTodayEntry,
  logCaffeineCup,
  setCheckInItem,
  toggleCheckInItem,
} from "../src/focusCheckin";
import { EvenHudController } from "../src/hudController";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { createInitialPostureCueState } from "../src/postureCue";
import type { CheckInItemKey, DailyCheckInStore, HudPage } from "../src/types";

const EMOJI_RE = /[\uD800-\uDFFF\u2600-\u27BF]/;

function makePage4Input(
  nowMs: number,
  checkInStore: DailyCheckInStore,
  selectedActionRow = 0,
  language: (typeof SUPPORTED_LANGUAGES)[number] = "ja"
) {
  return {
    nowMs,
    language,
    location: presetToLocation(findCityPreset("tokyo")),
    page: 3 as HudPage,
    overlay: "none" as const,
    circadian: null,
    barometric: null,
    airQuality: null,
    focusTimer: createInitialFocusTimer(25),
    checkInStore,
    waterGoalCups: 8,
    breathe60: createInactiveBreathe60(),
    postureCue: createInitialPostureCueState(),
    imuActive: false,
    isWearing: true,
    fetchedAtMs: nowMs,
    isOffline: false,
    statusBanner: "",
    selectedActionRow,
  };
}

describe("v0.4.1 Page 4/4 Virtual List (TextContainer), Long-Press Undo & Boundary Navigation", () => {
  it("builds Page 4/4 as bordered TextContainer (p4_actions, isEventCapture=1, 5 rows, no ListContainer) and preserves Row 0 leading spaces", () => {
    const nowMs = Date.UTC(2026, 11, 8, 7, 45, 0);
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-08", "caffeineCutoff", true);
    store = adjustWaterCups(store, "2026-12-08", 2);

    const frame = buildHudRenderFrame(makePage4Input(nowMs, store, 1, "ja"));
    expect(frame.listBoxes).toHaveLength(0);

    const box = frame.textBoxes.find((b) => b.containerName === "p4_actions");
    expect(box).toBeDefined();
    expect(box?.xPosition).toBe(180);
    expect(box?.yPosition).toBe(44);
    expect(box?.width).toBe(392);
    expect(box?.height).toBe(204);
    expect(box?.borderWidth).toBe(1);
    expect(box?.borderColor).toBe(5);
    expect(box?.borderRadius).toBe(8);
    expect(box?.paddingLength).toBe(8);
    expect(box?.isEventCapture).toBe(1);

    const lines = box!.content.split("\n");
    expect(lines).toHaveLength(5);
    // Row 0 MUST keep its two leading spaces when inactive (not trimmed!)
    expect(lines[0]).toBe("  [ ] 朝の光を浴びる (10分以上)");
    expect(lines[1]).toBe("> [x] 午後カフェイン控えめ");
    expect(lines[2]).toBe("  [ ] 集中タイマー 1回完了");
    expect(lines[3]).toBe("  水 2/8杯 [+1]");
    expect(lines[4]).toBe("  コーヒー 0杯 [+1]");

    const validation = validateEvenHubPageContainer({
      textObject: frame.textBoxes,
      imageObject: frame.imageBoxes,
      menuObject: { menuItems: frame.menuItems },
    });
    expect(validation.valid).toBe(true);
  });

  it("never calls rebuildPageContainer or re-uploads PNG on cursor moves, and never rebuilds on tap/undo", async () => {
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

    const nowMs = Date.UTC(2026, 11, 8, 7, 45, 0);
    let store = createInitialCheckInStore();

    const push = async (row: number) => {
      const frame = buildHudRenderFrame(makePage4Input(nowMs, store, row, "ja"));
      for (const img of frame.imageBoxes) {
        img.produceBytes = async () => [137, 80, 78, 71];
      }
      controller.render(frame);
      await new Promise((r) => setTimeout(r, 10));
    };

    // Initial render: 1 startup, 1 image upload
    await push(0);
    expect(createStartUpPageContainer).toHaveBeenCalledTimes(1);
    expect(rebuildPageContainer).toHaveBeenCalledTimes(0);
    expect(updateImageRawData).toHaveBeenCalledTimes(1);

    // Pure cursor movement 0 -> 1 -> 2 -> 3 -> 4 -> 3: ZERO rebuilds, ZERO extra image uploads!
    for (const row of [1, 2, 3, 4, 3]) {
      await push(row);
    }
    expect(rebuildPageContainer).toHaveBeenCalledTimes(0);
    expect(updateImageRawData).toHaveBeenCalledTimes(1);
    expect(textContainerUpgrade.mock.calls.length).toBe(5);
    for (const [callArg] of textContainerUpgrade.mock.calls as any[]) {
      expect(callArg.containerName).toBe("p4_actions");
    }

    // Tap Water +1 on Row 3 -> updates text in-place AND updates left summary PNG, STILL ZERO rebuildPageContainer!
    store = adjustWaterCups(store, "2026-12-08", 1);
    await push(3);
    expect(rebuildPageContainer).toHaveBeenCalledTimes(0);
    expect(updateImageRawData).toHaveBeenCalledTimes(2);
  });

  it("handles cursor stepping 0..4, Row 0 UP -> Page 3/4, Row 4 DOWN -> Page 1/4, tap toggle/+1, long-press uncheck-only/-1, and root 2x exit", async () => {
    let listener: ((event: EvenHubEvent) => void) | null = null;
    const shutDownPageContainer = vi.fn(async () => true);

    const bridge = {
      onEvenHubEvent: vi.fn((cb: (e: EvenHubEvent) => void) => {
        listener = cb;
        return () => {};
      }),
      onDeviceStatusChanged: vi.fn(() => () => {}),
      onLaunchSource: vi.fn(() => () => {}),
      shutDownPageContainer,
      imuControl: vi.fn(async () => true),
      createStartUpPageContainer: vi.fn(async () => 0),
      rebuildPageContainer: vi.fn(async () => true),
      textContainerUpgrade: vi.fn(async () => true),
      updateImageRawData: vi.fn(async () => ImageRawDataUpdateResult.success),
      getAppLocation: vi.fn(async () => null),
    } as unknown as EvenAppBridge;

    const todayKey = "2026-12-08";
    let page: HudPage = 3;
    let selectedRow = 0;
    let store = createInitialCheckInStore();

    const cancelItem = (key: CheckInItemKey) => {
      if (!getTodayEntry(store, todayKey)[key]) return; // uncheck-only no-op
      store = setCheckInItem(store, todayKey, key, false);
    };

    const controller = new EvenHudController({
      onNextPage: () => {
        if (page === 3) {
          if (selectedRow < 4) selectedRow += 1;
          else page = 0;
        } else {
          const next = ((page + 1) % 4) as HudPage;
          if (next === 3) selectedRow = 0;
          page = next;
        }
      },
      onPrevPage: () => {
        if (page === 3) {
          if (selectedRow > 0) selectedRow -= 1;
          else page = 2;
        } else {
          const prev = ((page + 3) % 4) as HudPage;
          if (prev === 3) selectedRow = 0;
          page = prev;
        }
      },
      onTap: () => {
        if (page !== 3) return;
        if (selectedRow === 0) store = toggleCheckInItem(store, todayKey, "morningDaylight");
        else if (selectedRow === 1) store = toggleCheckInItem(store, todayKey, "caffeineCutoff");
        else if (selectedRow === 2) store = toggleCheckInItem(store, todayKey, "focusBlock");
        else if (selectedRow === 3) store = adjustWaterCups(store, todayKey, 1);
        else if (selectedRow === 4) store = logCaffeineCup(store, todayKey, true);
      },
      onDoubleTap: () => {
        void controller.requestSystemExitConfirm();
      },
      onLongPress: () => {
        if (page !== 3) return;
        if (selectedRow === 0) cancelItem("morningDaylight");
        else if (selectedRow === 1) cancelItem("caffeineCutoff");
        else if (selectedRow === 2) cancelItem("focusBlock");
        else if (selectedRow === 3) store = adjustWaterCups(store, todayKey, -1);
        else if (selectedRow === 4) store = decrementCaffeineCup(store, todayKey);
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

    // Row 0 UP navigates to Page 3/4 (Breathing)
    listener!({ textEvent: { eventType: OsEventTypeList.SCROLL_TOP_EVENT } as any });
    expect(page).toBe(2);

    // Swipe DOWN from Page 3/4 re-enters Page 4/4 at Row 0
    listener!({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(3);
    expect(selectedRow).toBe(0);

    // Long-press on unchecked Row 0 is a safe no-op (MUST NOT check!)
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(getTodayEntry(store, todayKey).morningDaylight).toBe(false);
    expect(selectedRow).toBe(0);

    // Move to Row 1 -> Tap checks -> Cursor stays on Row 1 -> Long-press via sysEvent unchecks -> Cursor stays on Row 1
    listener!({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(selectedRow).toBe(1);
    listener!({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    expect(getTodayEntry(store, todayKey).caffeineCutoff).toBe(true);
    expect(selectedRow).toBe(1);
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(getTodayEntry(store, todayKey).caffeineCutoff).toBe(false);
    expect(selectedRow).toBe(1);

    // Move to Row 2 -> Tap checks -> Long-press via textEvent unchecks
    listener!({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(selectedRow).toBe(2);
    listener!({ textEvent: {} as any }); // proto3 default-0 CLICK_EVENT
    expect(getTodayEntry(store, todayKey).focusBlock).toBe(true);
    listener!({ textEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(getTodayEntry(store, todayKey).focusBlock).toBe(false);
    expect(selectedRow).toBe(2);

    // Move to Row 3 (Water) -> Tap twice (+2), Long-press (-1 -> 1), Long-press x2 clamps at 0
    listener!({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(selectedRow).toBe(3);
    listener!({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    listener!({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    expect(getTodayEntry(store, todayKey).waterCups).toBe(2);
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(getTodayEntry(store, todayKey).waterCups).toBe(1);
    expect(selectedRow).toBe(3);
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(getTodayEntry(store, todayKey).waterCups).toBe(0);

    // Move to Row 4 (Coffee) -> Tap (+1 late), Long-press (-1 -> 0, clamps at 0)
    listener!({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(selectedRow).toBe(4);
    listener!({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    expect(getTodayEntry(store, todayKey).caffeineCups).toBe(1);
    expect(getTodayEntry(store, todayKey).caffeineAfterCutoffCups).toBe(1);
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(getTodayEntry(store, todayKey).caffeineCups).toBe(0);
    expect(getTodayEntry(store, todayKey).caffeineAfterCutoffCups).toBe(0);
    listener!({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(getTodayEntry(store, todayKey).caffeineCups).toBe(0);

    // Row 4 DOWN navigates to Page 1/4 (Condition)
    listener!({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(0);

    // Double-tap on Page 4/4 invokes shutDownPageContainer(1)
    page = 3;
    listener!({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    await new Promise((r) => setTimeout(r, 10));
    expect(shutDownPageContainer).toHaveBeenCalledWith(1);
  });

  it("ensures compact single-line hudFooterP3, <= 60B lines, and zero emojis across all 8 languages", () => {
    const nowMs = Date.UTC(2026, 11, 8, 7, 45, 0);
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-08", "morningDaylight", true);
    store = adjustWaterCups(store, "2026-12-08", 3);
    store = logCaffeineCup(store, "2026-12-08", true);

    expect(getStrings("ja").hudFooterP3).toBe("[上下]選択 [タップ]記録 [長押し]取消 [2回]終了");
    expect(getStrings("en").hudFooterP3).toBe("[Scroll] Move [Tap] Log [Hold] Undo [2x] Exit");

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      expect(t.hudFooterP3).not.toMatch(EMOJI_RE);
      expect(t.hudFooterP3.length).toBeLessThanOrEqual(52);

      const frame = buildHudRenderFrame(makePage4Input(nowMs, store, 2, lang));
      const box = frame.textBoxes.find((b) => b.containerName === "p4_actions")!;
      const lines = box.content.split("\n");
      expect(lines).toHaveLength(5);
      for (const line of lines) {
        expect(utf8ByteLength(line), `Line too long in ${lang}: "${line}"`).toBeLessThanOrEqual(60);
        expect(line).not.toMatch(EMOJI_RE);
      }
    }
  });
});
