import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { OsEventTypeList, type EvenAppBridge, type EvenHubEvent } from "@evenrealities/even_hub_sdk";
import { findCityPreset, presetToLocation } from "../src/cities";
import { createInitialCheckInStore, createInitialFocusTimer, cycleTimerPreset } from "../src/focusCheckin";
import { EvenHudController } from "../src/hudController";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { saveLocation, STORAGE_KEYS, type StorageLike } from "../src/storage";
import type { HudPage, HudViewMode } from "../src/types";

function createMockBridge() {
  let listener: ((event: EvenHubEvent) => void) | null = null;
  const shutDownPageContainer = vi.fn(async (_mode?: number) => true);
  const bridge = {
    onEvenHubEvent: vi.fn((cb: (event: EvenHubEvent) => void) => {
      listener = cb;
      return () => {
        listener = null;
      };
    }),
    shutDownPageContainer,
    createStartUpPageContainer: vi.fn(async () => 0),
    rebuildPageContainer: vi.fn(async () => true),
    textContainerUpgrade: vi.fn(async () => true),
    getAppLocation: vi.fn(async () => null),
  } as unknown as EvenAppBridge;

  return {
    bridge,
    shutDownPageContainer,
    emit(event: EvenHubEvent) {
      if (!listener) throw new Error("No EvenHubEvent listener registered");
      listener(event);
    },
  };
}

describe("Root double-tap exit compliance & sub-view navigation", () => {
  it("invokes bridge.shutDownPageContainer(1) on DOUBLE_CLICK_EVENT across all 3 root pages", async () => {
    const { bridge, shutDownPageContainer, emit } = createMockBridge();

    let viewMode: HudViewMode = "expanded";
    let page: HudPage = 0;

    const controller = new EvenHudController({
      onNextPage: () => {
        page = ((page + 1) % 3) as HudPage;
      },
      onPrevPage: () => {
        page = ((page + 2) % 3) as HudPage;
      },
      onTap: () => {},
      onDoubleTap: () => {
        if (viewMode === "card") {
          viewMode = "expanded";
        } else {
          void controller.requestSystemExitConfirm();
        }
      },
      onLongPress: () => {},
      onMenuAction: () => {},
      onForegroundEnter: () => {},
      onLog: () => {},
      onBridgeStatusChange: () => {},
    });

    controller.attachBridge(bridge);

    for (const rootPage of [0, 1, 2] as const) {
      page = rootPage;
      viewMode = "expanded";
      emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    }

    expect(shutDownPageContainer).toHaveBeenCalledTimes(3);
    expect(shutDownPageContainer).toHaveBeenNthCalledWith(1, 1);
    expect(shutDownPageContainer).toHaveBeenNthCalledWith(2, 1);
    expect(shutDownPageContainer).toHaveBeenNthCalledWith(3, 1);
    // Must NEVER use mode 0 (immediate silent exit without confirmation dialog)
    expect(shutDownPageContainer).not.toHaveBeenCalledWith(0);
  });

  it("returns from Compact Summary Card sub-view to root Expanded view on DOUBLE_CLICK_EVENT without exiting", () => {
    const { bridge, shutDownPageContainer, emit } = createMockBridge();

    let viewMode: HudViewMode = "card";
    let page: HudPage = 0;
    let timer = createInitialFocusTimer(25);

    const controller = new EvenHudController({
      onNextPage: () => {
        page = ((page + 1) % 3) as HudPage;
      },
      onPrevPage: () => {
        page = ((page + 2) % 3) as HudPage;
      },
      onTap: () => {},
      onDoubleTap: () => {
        if (viewMode === "card") {
          viewMode = "expanded";
        } else {
          void controller.requestSystemExitConfirm();
        }
      },
      onLongPress: () => {
        if (viewMode === "expanded" && page === 2) {
          timer = cycleTimerPreset(timer);
        } else if (viewMode === "expanded") {
          viewMode = "card";
        }
      },
      onMenuAction: () => {},
      onForegroundEnter: () => {},
      onLog: () => {},
      onBridgeStatusChange: () => {},
    });

    controller.attachBridge(bridge);

    // Double-tap in Card sub-view -> back to root Expanded view, NO exit call
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(viewMode).toBe("expanded");
    expect(shutDownPageContainer).not.toHaveBeenCalled();

    // Long-press on Page 1 -> opens Card sub-view
    emit({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(viewMode).toBe("card");

    // Double-tap again -> back to root Expanded view
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(viewMode).toBe("expanded");
    expect(shutDownPageContainer).not.toHaveBeenCalled();

    // Long-press on Page 3 -> switches timer preset (25m -> 50m), stays on Expanded view
    page = 2;
    emit({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT } as any });
    expect(viewMode).toBe("expanded");
    expect(timer.presetMinutes).toBe(50);

    // Double-tap now on root Page 3 -> calls shutDownPageContainer(1)
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(shutDownPageContainer).toHaveBeenCalledTimes(1);
    expect(shutDownPageContainer).toHaveBeenCalledWith(1);
  });

  it("renders crisp single-line [2x] Exit footers on all 3 root pages and [Tap/2x] Back on Card", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const base = {
      nowMs: Date.UTC(2026, 11, 8, 0, 0, 0),
      location: loc,
      circadian: null,
      barometric: null,
      airQuality: null,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: createInitialCheckInStore(),
      fetchedAtMs: null,
      isOffline: false,
      statusBanner: "",
    };

    for (const p of [0, 1, 2] as const) {
      const f = buildHudRenderFrame({ ...base, viewMode: "expanded", page: p });
      expect(f.footer).toContain("[2x] Exit");
      expect(f.footer.length).toBeLessThanOrEqual(48);
    }

    const cardFrame = buildHudRenderFrame({ ...base, viewMode: "card", page: 0 });
    expect(cardFrame.footer).toContain("[Tap/2x] Back");
    expect(cardFrame.footer.length).toBeLessThanOrEqual(48);
  });
});

describe("Declarative Glasses Widget files & localStorage mirror", () => {
  it("mirrors location into plain localStorage keys for widget config bindings", () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };
    const loc = presetToLocation(findCityPreset("berlin"));
    expect(saveLocation(loc, storage)).toBe(true);
    expect(map.get(STORAGE_KEYS.widgetLat)).toBe("52.5200");
    expect(map.get(STORAGE_KEYS.widgetLon)).toBe("13.4050");
    expect(map.get(STORAGE_KEYS.widgetCity)).toBe("Berlin");
  });

  it("ships valid Card (352x288) and Expanded (576x288) declarative widget files", () => {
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

    // Regression guard for Even Hub server widget preview (code 1008):
    // Every JSONPath in data.responseMap must resolve to a non-null, non-undefined value
    // on both defaultData.response and fixture.json response.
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
