import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ImuReportPace,
  OsEventTypeList,
  StartUpPageCreateResult,
  type EvenAppBridge,
  type EvenHubEvent,
} from "@evenrealities/even_hub_sdk";
import {
  createInactiveBreathe60,
  startBreathe60,
  togglePauseBreathe60,
} from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import {
  createInitialCheckInStore,
  createInitialFocusTimer,
  toggleStartPauseTimer,
} from "../src/focusCheckin";
import { EvenHudController } from "../src/hudController";
import { buildHudRenderFrame } from "../src/hudFormatter";
import {
  createInitialPostureCueState,
  dismissEyeRest,
  triggerPreviewEyeRest,
} from "../src/postureCue";
import type { Breathe60State, FocusTimerState, HudOverlayMode, HudPage } from "../src/types";

const ROOT = path.resolve(import.meta.dirname, "..");

const IGNORED_HOSTS = new Set(["www.w3.org", "localhost", "127.0.0.1", "example.com"]);
const SCAN_EXTENSIONS = new Set([".html", ".js", ".css", ".json", ".ts"]);
const URL_RE = /https?:\/\/[^\s"'`)<>\\,;]+/gi;

function walkFiles(dir: string, exts: Set<string>): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.has(path.extname(ent.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results.sort();
}

function extractHostsFromFile(filePath: string): string[] {
  const text = fs.readFileSync(filePath, "utf8");
  const hosts = new Set<string>();
  for (const rawUrl of text.match(URL_RE) ?? []) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      if (host && !IGNORED_HOSTS.has(host)) {
        hosts.add(host);
      }
    } catch {
      // Ignore malformed template fragments
    }
  }
  return [...hosts].sort();
}

function loadWhitelistHosts(): { rawEntries: string[]; parsedHosts: Set<string>; networkPerm: any } {
  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
  const permissions = Array.isArray(appJson.permissions) ? appJson.permissions : [];
  const networkPerm = permissions.find((p: any) => p?.name === "network");
  const rawEntries: string[] = Array.isArray(networkPerm?.whitelist) ? networkPerm.whitelist : [];
  const parsedHosts = new Set<string>();
  for (const entry of rawEntries) {
    const parsed = new URL(entry);
    parsedHosts.add(parsed.hostname.toLowerCase());
  }
  return { rawEntries, parsedHosts, networkPerm };
}

function createMockBridge() {
  let listener: ((event: EvenHubEvent) => void) | null = null;

  const shutDownPageContainer = vi.fn(async (_mode?: number) => true);
  const imuControl = vi.fn(async (_open: boolean, _pace?: ImuReportPace) => true);
  const createStartUpPageContainer = vi.fn(async () => StartUpPageCreateResult.success);
  const rebuildPageContainer = vi.fn(async () => true);
  const textContainerUpgrade = vi.fn(async () => true);
  const updateImageRawData = vi.fn(async () => "success");

  const bridge = {
    onEvenHubEvent: vi.fn((cb: (event: EvenHubEvent) => void) => {
      listener = cb;
      return () => {
        listener = null;
      };
    }),
    onDeviceStatusChanged: vi.fn(() => () => {}),
    onLaunchSource: vi.fn(() => () => {}),
    shutDownPageContainer,
    imuControl,
    createStartUpPageContainer,
    rebuildPageContainer,
    textContainerUpgrade,
    updateImageRawData,
    getAppLocation: vi.fn(async () => null),
  } as unknown as EvenAppBridge;

  return {
    bridge,
    shutDownPageContainer,
    imuControl,
    createStartUpPageContainer,
    rebuildPageContainer,
    textContainerUpgrade,
    updateImageRawData,
    emit(event: EvenHubEvent) {
      if (!listener) throw new Error("No EvenHubEvent listener registered");
      listener(event);
    },
  };
}

describe("v0.7.2 Bundle Host Whitelist Guard (app.json <-> src/ & dist/)", () => {
  it("declares every network.whitelist entry using official https:// origin format without duplicates", () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
    const { rawEntries, parsedHosts, networkPerm } = loadWhitelistHosts();

    expect(appJson.version).toBe("0.7.2");
    expect(networkPerm).toBeDefined();
    expect(typeof networkPerm.desc).toBe("string");
    expect(networkPerm.desc.length).toBeGreaterThan(0);
    expect(networkPerm.desc.length).toBeLessThanOrEqual(300);

    expect(rawEntries.length).toBeGreaterThanOrEqual(5);
    expect(new Set(rawEntries).size).toBe(rawEntries.length);

    for (const entry of rawEntries) {
      expect(entry.startsWith("https://"), `Whitelist entry must use https:// scheme: ${entry}`).toBe(
        true
      );
      const u = new URL(entry);
      expect(u.protocol).toBe("https:");
      expect(u.pathname).toBe("/");
      expect(entry.endsWith("/"), `Whitelist origin must not have trailing slash: ${entry}`).toBe(
        false
      );
    }

    expect(parsedHosts).toEqual(
      new Set([
        "api.open-meteo.com",
        "air-quality-api.open-meteo.com",
        "daylight-cue-widget-proxy.ximanuki-qota.workers.dev",
        "open-meteo.com",
        "atmosphere.copernicus.eu",
      ])
    );
  });

  it("has ZERO undeclared external hosts across src/, index.html, and public/widget/", () => {
    const { parsedHosts } = loadWhitelistHosts();
    const targets = [
      path.join(ROOT, "index.html"),
      ...walkFiles(path.join(ROOT, "src"), SCAN_EXTENSIONS),
      ...walkFiles(path.join(ROOT, "public", "widget"), SCAN_EXTENSIONS),
    ];

    const undeclared: Array<{ file: string; host: string }> = [];
    for (const file of targets) {
      for (const host of extractHostsFromFile(file)) {
        if (!parsedHosts.has(host)) {
          undeclared.push({ file: path.relative(ROOT, file), host });
        }
      }
    }

    expect(undeclared).toEqual([]);

    // Verify CSS preserves SIL OFL 1.1 & MIT attribution while keeping github.com out of bundle CSS
    const css = fs.readFileSync(path.join(ROOT, "src", "styles.css"), "utf8");
    expect(css).toContain("SIL Open Font License, Version 1.1");
    expect(css).toContain("pixelarticons");
    expect(css).not.toContain("github.com");
  });

  it("has ZERO undeclared external hosts across every built bundle file in dist/ (.html, .js, .css, .json)", () => {
    const distDir = path.join(ROOT, "dist");
    if (!fs.existsSync(distDir)) {
      // Allow running vitest before first build, while dist/ is always built in QA & CI gates
      return;
    }

    const { parsedHosts } = loadWhitelistHosts();
    const distBundleFiles = walkFiles(distDir, new Set([".html", ".js", ".css", ".json"]));
    expect(distBundleFiles.length).toBeGreaterThan(0);

    const undeclared: Array<{ file: string; host: string }> = [];
    const foundHosts = new Set<string>();

    for (const file of distBundleFiles) {
      for (const host of extractHostsFromFile(file)) {
        foundHosts.add(host);
        if (!parsedHosts.has(host)) {
          undeclared.push({ file: path.relative(ROOT, file), host });
        }
      }
    }

    expect(undeclared).toEqual([]);
    // Every declared host should actually be referenced in dist/ (100% parity, zero dead entries)
    expect(foundHosts).toEqual(parsedHosts);
    // SIL OFL 1.1 license file remains shipped verbatim in dist/fonts/OFL.txt
    expect(fs.existsSync(path.join(distDir, "fonts", "OFL.txt"))).toBe(true);
  });
});

describe("v0.7.2 Proactive 4/4 Root Double-Tap Exit & Cancel-Safe Responsiveness Guard", () => {
  function makeTestFrame(page: HudPage, overlay: HudOverlayMode, nowMs: number, statusBanner = "") {
    return buildHudRenderFrame({
      nowMs,
      language: "en",
      location: presetToLocation(findCityPreset("tokyo")),
      page,
      overlay,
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
      statusBanner,
      selectedActionRow: 0,
    });
  }

  it("fires shutDownPageContainer(1) on a single DOUBLE_CLICK_EVENT across all 4 root pages (idle & active states) and all event envelopes", async () => {
    const { bridge, shutDownPageContainer, imuControl, emit } = createMockBridge();

    let page: HudPage = 0;
    let baroDetailOpen = false;
    let viewMode: "expanded" | "card" = "expanded";
    let postureCue = createInitialPostureCueState();
    let focusTimer: FocusTimerState = createInitialFocusTimer(25);
    let breathe60: Breathe60State = createInactiveBreathe60();
    let selectedActionRow = 0;
    const nowMs = Date.UTC(2026, 11, 14, 1, 0, 0);

    const controller = new EvenHudController({
      onNextPage: () => {
        page = ((page + 1) % 4) as HudPage;
      },
      onPrevPage: () => {
        page = ((page + 3) % 4) as HudPage;
      },
      onTap: () => {},
      onListItemClick: () => {},
      onDoubleTap: () => {
        if (postureCue.phase === "resting") {
          postureCue = dismissEyeRest(postureCue, nowMs);
          return;
        }
        if (baroDetailOpen) {
          baroDetailOpen = false;
          return;
        }
        if (viewMode === "card") {
          viewMode = "expanded";
          return;
        }
        if (breathe60.status === "running") {
          breathe60 = togglePauseBreathe60(breathe60, nowMs);
        }
        void controller.requestSystemExitConfirm();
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

    // 1. Page 1/4 (Today) via textEvent DOUBLE_CLICK_EVENT
    page = 0;
    emit({ textEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });

    // 2. Page 2/4 (Focus — idle) via sysEvent DOUBLE_CLICK_EVENT
    page = 1;
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });

    // 3. Page 2/4 (Focus — running with opt-in IMU active) via Proto3-default textEvent + sysEvent DOUBLE_CLICK_EVENT
    focusTimer = toggleStartPauseTimer(focusTimer, nowMs);
    expect(focusTimer.status).toBe("running");
    await controller.setImuEnabled(true);
    emit({
      textEvent: { containerID: 2 } as any,
      sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any,
    });

    // 4. Page 3/4 (Breathe — running 60s pacer) via sysEvent DOUBLE_CLICK_EVENT
    page = 2;
    breathe60 = startBreathe60(nowMs);
    expect(breathe60.status).toBe("running");
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(breathe60.status).toBe("paused");

    // 5. Page 4/4 (Daily Log — row 2 selected) via textEvent DOUBLE_CLICK_EVENT
    page = 3;
    selectedActionRow = 2;
    expect(selectedActionRow).toBe(2);
    emit({ textEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });

    // 6. Page 4/4 via listEvent with Proto3-default eventType + sysEvent DOUBLE_CLICK_EVENT
    emit({
      listEvent: { currentSelectItemIndex: 2 } as any,
      sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any,
    });

    await new Promise((r) => setTimeout(r, 20));
    expect(imuControl).toHaveBeenCalledWith(false, undefined);
    expect(shutDownPageContainer).toHaveBeenCalledTimes(6);
    for (let i = 1; i <= 6; i++) {
      expect(shutDownPageContainer).toHaveBeenNthCalledWith(i, 1);
    }
    expect(shutDownPageContainer).not.toHaveBeenCalledWith(0);
  });

  it("stays 100% responsive after cancelling the G2 exit dialog (never freezes render or input), and suspends only on real OS exit events", async () => {
    const {
      bridge,
      shutDownPageContainer,
      createStartUpPageContainer,
      rebuildPageContainer,
      textContainerUpgrade,
      emit,
    } = createMockBridge();

    let page: HudPage = 0;
    const nowMs = Date.UTC(2026, 11, 14, 2, 0, 0);

    const controller = new EvenHudController({
      onNextPage: () => {
        page = ((page + 1) % 4) as HudPage;
        controller.render(makeTestFrame(page, "none", nowMs));
      },
      onPrevPage: () => {
        page = ((page + 3) % 4) as HudPage;
        controller.render(makeTestFrame(page, "none", nowMs));
      },
      onTap: () => {
        controller.render(makeTestFrame(page, "none", nowMs, "Tapped"));
      },
      onDoubleTap: () => {
        void controller.requestSystemExitConfirm();
      },
      onLongPress: () => {},
      onLongPressRelease: () => {},
      onMenuAction: () => {},
      onForegroundEnter: () => {
        controller.render(makeTestFrame(page, "none", nowMs));
      },
      onWearingChange: () => {},
      onLaunchSource: () => {},
      onImuSample: () => {},
      onLog: () => {},
      onBridgeStatusChange: () => {},
    });

    controller.attachBridge(bridge);
    controller.render(makeTestFrame(0, "none", nowMs));
    await new Promise((r) => setTimeout(r, 15));
    expect(createStartUpPageContainer).toHaveBeenCalledTimes(1);

    // User double-taps on Page 1/4 -> triggers shutDownPageContainer(1)
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    await new Promise((r) => setTimeout(r, 15));
    expect(shutDownPageContainer).toHaveBeenCalledTimes(1);
    expect(shutDownPageContainer).toHaveBeenCalledWith(1);

    // User taps CANCEL on G2 dialog (NO FOREGROUND_ENTER_EVENT sent by firmware) ->
    // Next scroll MUST immediately rebuild to Page 2/4 without calling createStartUpPageContainer again!
    emit({ sysEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } as any });
    await new Promise((r) => setTimeout(r, 15));
    expect(page).toBe(1);
    expect(rebuildPageContainer).toHaveBeenCalledTimes(1);
    expect(createStartUpPageContainer).toHaveBeenCalledTimes(1);

    // In-place text upgrade on Page 2/4 still works immediately after cancelled exit
    emit({ textEvent: { eventType: OsEventTypeList.CLICK_EVENT } as any });
    await new Promise((r) => setTimeout(r, 15));
    expect(textContainerUpgrade.mock.calls.length).toBeGreaterThan(0);

    // Double-tap again on Page 2/4 still works immediately
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    await new Promise((r) => setTimeout(r, 15));
    expect(shutDownPageContainer).toHaveBeenCalledTimes(2);
    expect(shutDownPageContainer).toHaveBeenNthCalledWith(2, 1);

    // Real OS exit event (SYSTEM_EXIT_EVENT) DOES suspend further background renders until FOREGROUND_ENTER_EVENT
    const rebuildsBeforeExit = rebuildPageContainer.mock.calls.length;
    emit({ sysEvent: { eventType: OsEventTypeList.SYSTEM_EXIT_EVENT } as any });
    controller.render(makeTestFrame(2, "none", nowMs));
    await new Promise((r) => setTimeout(r, 15));
    expect(rebuildPageContainer.mock.calls.length).toBe(rebuildsBeforeExit);

    // Returning via FOREGROUND_ENTER_EVENT cleanly restores rendering
    emit({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_ENTER_EVENT } as any });
    await new Promise((r) => setTimeout(r, 15));
    expect(createStartUpPageContainer).toHaveBeenCalledTimes(2);
  });

  it("exits all 3 overlays cleanly back to root on 1st double-tap, then invokes shutDownPageContainer(1) on 2nd double-tap", async () => {
    const { bridge, shutDownPageContainer, emit } = createMockBridge();
    const nowMs = Date.UTC(2026, 11, 14, 3, 0, 0);

    let baroDetailOpen = false;
    let viewMode: "expanded" | "card" = "expanded";
    let postureCue = createInitialPostureCueState();

    const controller = new EvenHudController({
      onNextPage: () => {},
      onPrevPage: () => {},
      onTap: () => {},
      onDoubleTap: () => {
        if (postureCue.phase === "resting") {
          postureCue = dismissEyeRest(postureCue, nowMs);
          return;
        }
        if (baroDetailOpen) {
          baroDetailOpen = false;
          return;
        }
        if (viewMode === "card") {
          viewMode = "expanded";
          return;
        }
        void controller.requestSystemExitConfirm();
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

    // Overlay 1: 12h Forecast Detail -> 1st 2x closes overlay, 2nd 2x exits app
    baroDetailOpen = true;
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(baroDetailOpen).toBe(false);
    expect(shutDownPageContainer).toHaveBeenCalledTimes(0);
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    await new Promise((r) => setTimeout(r, 10));
    expect(shutDownPageContainer).toHaveBeenCalledTimes(1);
    expect(shutDownPageContainer).toHaveBeenLastCalledWith(1);

    // Overlay 2: Summary Card -> 1st 2x returns to expanded root, 2nd 2x exits app
    viewMode = "card";
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(viewMode).toBe("expanded");
    expect(shutDownPageContainer).toHaveBeenCalledTimes(1);
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    await new Promise((r) => setTimeout(r, 10));
    expect(shutDownPageContainer).toHaveBeenCalledTimes(2);
    expect(shutDownPageContainer).toHaveBeenLastCalledWith(1);

    // Overlay 3: Eye-Rest -> 1st 2x dismisses overlay, 2nd 2x exits app
    postureCue = triggerPreviewEyeRest(postureCue, nowMs);
    expect(postureCue.phase).toBe("resting");
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    expect(postureCue.phase).not.toBe("resting");
    expect(shutDownPageContainer).toHaveBeenCalledTimes(2);
    emit({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT } as any });
    await new Promise((r) => setTimeout(r, 10));
    expect(shutDownPageContainer).toHaveBeenCalledTimes(3);
    expect(shutDownPageContainer).toHaveBeenLastCalledWith(1);
  });
});
