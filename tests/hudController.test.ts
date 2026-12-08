import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  EventSourceType,
  ImuReportPace,
  OsEventTypeList,
  type EvenAppBridge,
  type EvenHubEvent,
} from "@evenrealities/even_hub_sdk";
import { createInactiveBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import { createInitialCheckInStore, createInitialFocusTimer } from "../src/focusCheckin";
import { EvenHudController } from "../src/hudController";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { createInitialPostureCueState } from "../src/postureCue";
import { saveLocation, STORAGE_KEYS, syncWidgetLanguageKeys, type StorageLike } from "../src/storage";
import type { HudOverlayMode, HudPage } from "../src/types";

function createMockBridge() {
  let listener: ((event: EvenHubEvent) => void) | null = null;
  let wearingListener: ((status: any) => void) | null = null;
  let launchListener: ((src: any) => void) | null = null;

  const shutDownPageContainer = vi.fn(async (_mode?: number) => true);
  const imuControl = vi.fn(async (_open: boolean, _pace?: ImuReportPace) => true);
  const createStartUpPageContainer = vi.fn(async () => 0);
  const rebuildPageContainer = vi.fn(async () => true);
  const textContainerUpgrade = vi.fn(async () => true);

  const bridge = {
    onEvenHubEvent: vi.fn((cb: (event: EvenHubEvent) => void) => {
      listener = cb;
      return () => {
        listener = null;
      };
    }),
    onDeviceStatusChanged: vi.fn((cb: (status: any) => void) => {
      wearingListener = cb;
      return () => {
        wearingListener = null;
      };
    }),
    onLaunchSource: vi.fn((cb: (src: any) => void) => {
      launchListener = cb;
      return () => {
        launchListener = null;
      };
    }),
    shutDownPageContainer,
    imuControl,
    createStartUpPageContainer,
    rebuildPageContainer,
    textContainerUpgrade,
    updateImageRawData: vi.fn(async () => "success"),
    getAppLocation: vi.fn(async () => null),
  } as unknown as EvenAppBridge;

  return {
    bridge,
    shutDownPageContainer,
    imuControl,
    createStartUpPageContainer,
    rebuildPageContainer,
    textContainerUpgrade,
    emit(event: EvenHubEvent) {
      if (!listener) throw new Error("No EvenHubEvent listener registered");
      listener(event);
    },
    emitWearing(isWearing: boolean) {
      wearingListener?.({ isWearing });
    },
    emitLaunch(src: "appMenu" | "glassesMenu") {
      launchListener?.(src);
    },
  };
}

describe("Root double-tap exit compliance, IMU stop, listEvent, & sub-view navigation", () => {
  it("invokes imuControl(false) and bridge.shutDownPageContainer(1) on root DOUBLE_CLICK_EVENT (including Page 3 listEvent)", async () => {
    const { bridge, shutDownPageContainer, imuControl, emit } = createMockBridge();

    let overlay: HudOverlayMode = "none";
    let page: HudPage = 0;

    const controller = new EvenHudController({
      onNextPage: () => {
        page = ((page + 1) % 3) as HudPage;
      },
      onPrevPage: () => {
        page = ((page + 2) % 3) as HudPage;
      },
      onTap: () => {},
      onListItemClick: () => {},
      onDoubleTap: () => {
        if (overlay !== "none") {
          overlay = "none";
        } else {
          void controller.requestSystemExitConfirm();
        }
      },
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
    await controller.setImuEnabled(true);
    expect(imuControl).toHaveBeenCalledWith(true, ImuReportPace.P1000);

    // Page 1 & Page 2 via sysEvent
    for (const rootPage of [0, 1] as const) {
      page = rootPage;
      overlay = "none";
      emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    }
    // Page 3 via listEvent DOUBLE_CLICK_EVENT
    page = 2;
    overlay = "none";
    emit({ listEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });

    await new Promise((r) => setTimeout(r, 10));
    expect(imuControl).toHaveBeenCalledWith(false, undefined);
    expect(shutDownPageContainer).toHaveBeenCalledTimes(3);
    expect(shutDownPageContainer).toHaveBeenNthCalledWith(1, 1);
    expect(shutDownPageContainer).toHaveBeenNthCalledWith(2, 1);
    expect(shutDownPageContainer).toHaveBeenNthCalledWith(3, 1);
    expect(shutDownPageContainer).not.toHaveBeenCalledWith(0);
  });

  it("routes Page 1 tap -> baroDetail, Page 2 hold -> breathe60, Page 3 list clicks (CLICK_EVENT + undefined), and sub-view 2x -> back", () => {
    const { bridge, shutDownPageContainer, emit } = createMockBridge();

    let overlay: HudOverlayMode = "none";
    let page: HudPage = 0;
    const clickedIndices: number[] = [];

    const controller = new EvenHudController({
      onNextPage: () => {
        page = ((page + 1) % 3) as HudPage;
      },
      onPrevPage: () => {
        page = ((page + 2) % 3) as HudPage;
      },
      onTap: () => {
        if (overlay === "baroDetail") {
          overlay = "none";
        } else if (overlay === "none" && page === 0) {
          overlay = "baroDetail";
        }
      },
      onListItemClick: (index) => {
        clickedIndices.push(index);
        if (index === 5) page = 0;
      },
      onDoubleTap: () => {
        if (overlay !== "none") {
          overlay = "none";
        } else {
          void controller.requestSystemExitConfirm();
        }
      },
      onLongPress: (source) => {
        if (overlay !== "none") {
          overlay = "none";
          return;
        }
        if (page === 1) {
          overlay = "breathe60";
        } else if (page === 2) {
          page = 0;
        } else if (source === EventSourceType.TOUCH_EVENT_FROM_GLASSES_L) {
          overlay = "breathe60";
        } else {
          overlay = "card";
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

    // Page 1 tap opens Baro Detail; double-tap returns to Page 1 WITHOUT exiting
    emit({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    expect(overlay).toBe("baroDetail");
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(overlay).toBe("none");
    expect(shutDownPageContainer).not.toHaveBeenCalled();

    // Page 2 any long-press opens 60s Breathe; double-tap returns to Page 2 WITHOUT exiting
    page = 1;
    emit({
      sysEvent: {
        eventType: OsEventTypeList.LONG_PRESS_EVENT,
        eventSource: EventSourceType.TOUCH_EVENT_FROM_GLASSES_R,
      } as any,
    });
    expect(overlay).toBe("breathe60");
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(overlay).toBe("none");
    expect(shutDownPageContainer).not.toHaveBeenCalled();

    // Page 3 listEvent: proto3 default-0 omitted (undefined eventType & index) AND explicit CLICK_EVENT
    page = 2;
    emit({ listEvent: {} as any }); // defaults to index 0 click
    emit({
      listEvent: {
        eventType: OsEventTypeList.CLICK_EVENT,
        currentSelectItemIndex: 3,
      } as any,
    });
    // Scroll events on listEvent must NOT change page
    emit({ listEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    expect(page).toBe(2);
    // Row 5 jumps back to Page 1
    emit({
      listEvent: {
        eventType: OsEventTypeList.CLICK_EVENT,
        currentSelectItemIndex: 5,
      } as any,
    });
    expect(clickedIndices).toEqual([0, 3, 5]);
    expect(page).toBe(0);
    expect(shutDownPageContainer).not.toHaveBeenCalled();
  });

  it("renders crisp single-line [2x] Exit footers on all 3 root pages and Back on sub-views", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const base = {
      nowMs: Date.UTC(2026, 11, 8, 0, 0, 0),
      language: "en" as const,
      location: loc,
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
    };

    for (const p of [0, 1, 2] as const) {
      const f = buildHudRenderFrame({ ...base, overlay: "none", page: p });
      expect(f.footer).toContain("[2x] Exit");
      expect(f.footer.length).toBeLessThanOrEqual(52);
    }

    for (const ov of ["card", "baroDetail", "breathe60"] as const) {
      const f = buildHudRenderFrame({ ...base, overlay: ov, page: 0 });
      expect(f.footer).toContain("Back");
      expect(f.footer.length).toBeLessThanOrEqual(52);
    }
  });
});

describe("Declarative Glasses Widget files & localStorage mirror", () => {
  it("mirrors location and localized labels into plain localStorage keys for widget bindings", () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };
    const loc = presetToLocation(findCityPreset("berlin"));
    expect(saveLocation(loc, storage)).toBe(true);
    syncWidgetLanguageKeys("ja", storage);
    expect(map.get(STORAGE_KEYS.widgetLat)).toBe("52.5200");
    expect(map.get(STORAGE_KEYS.widgetLon)).toBe("13.4050");
    expect(map.get(STORAGE_KEYS.widgetCity)).toBe("Berlin");
    expect(map.get(STORAGE_KEYS.widgetTitle)).toBe("光・気圧");
    expect(map.get(STORAGE_KEYS.widgetLblCloud)).toBe("くもり");
  });

  it("ships valid Card (352x288) and Expanded (576x288) widget files with raw Open-Meteo responseMap match", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/widget/manifest.json"), "utf8"));
    const layout = JSON.parse(fs.readFileSync(path.join(root, "public/widget/layout.json"), "utf8"));
    const fixture = JSON.parse(fs.readFileSync(path.join(root, "public/widget/fixture.json"), "utf8"));

    expect(manifest.layout).toBe("layout.json");
    expect(manifest.data.endpoint).toMatch(/^https:\/\/api\.open-meteo\.com\/v1\/forecast/);
    expect(manifest.data.interval).toBeGreaterThanOrEqual(60);

    for (const c of layout.card.textObject) {
      expect(c.xPosition + c.width).toBeLessThanOrEqual(352);
      expect(c.yPosition + c.height).toBeLessThanOrEqual(288);
    }
    for (const c of layout.expanded.textObject) {
      expect(c.xPosition + c.width).toBeLessThanOrEqual(576);
      expect(c.yPosition + c.height).toBeLessThanOrEqual(288);
    }

    const resolveJsonPath = (obj: unknown, expr: string): unknown => {
      expect(expr.startsWith("$.")).toBe(true);
      const segments = expr.slice(2).split(".");
      let cur: any = obj;
      for (const seg of segments) {
        const match = /^([A-Za-z0-9_]+)(?:\[(\d+)\])?$/.exec(seg);
        if (!match) throw new Error(`Unsupported JSONPath segment: ${seg}`);
        cur = cur?.[match[1]];
        if (match[2] !== undefined) {
          cur = cur?.[Number(match[2])];
        }
      }
      return cur;
    };

    const responseMap = manifest.data.responseMap as Record<string, string>;
    expect(Object.keys(responseMap).length).toBeGreaterThan(0);
    for (const [key, jsonPath] of Object.entries(responseMap)) {
      const fromDefault = resolveJsonPath(manifest.defaultData.response, jsonPath);
      expect(fromDefault, `defaultData.response missing ${key} (${jsonPath})`).not.toBeUndefined();
      expect(fromDefault, `defaultData.response null for ${key} (${jsonPath})`).not.toBeNull();

      const fromFixture = resolveJsonPath(fixture.response, jsonPath);
      expect(fromFixture, `fixture.json missing ${key} (${jsonPath})`).not.toBeUndefined();
      expect(fromFixture, `fixture.json null for ${key} (${jsonPath})`).not.toBeNull();
    }
  });
});
