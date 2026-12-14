import {
  AppLocationAccuracy,
  CreateStartUpPageContainer,
  EventSourceType,
  formatEvenHubPageContainerValidationError,
  ImageContainerProperty,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  ImuReportPace,
  ListContainerProperty,
  ListItemContainerProperty,
  MenuContainerProperty,
  MenuItemProperty,
  OsEventTypeList,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  validateEvenHubPageContainer,
  waitForEvenAppBridge,
  type AppLocation,
  type DeviceStatus,
  type EvenAppBridge,
  type EvenHubEvent,
  type LaunchSource,
} from "@evenrealities/even_hub_sdk";
import { MENU_IDS, type HudRenderFrame } from "./hudFormatter";
import { ImageTransferQueue } from "./imageQueue";
import type { ImuSample } from "./types";

export interface HudActionCallbacks {
  onNextPage: () => void;
  onPrevPage: () => void;
  onTap: () => void;
  onListItemClick?: (index: number) => void;
  onDoubleTap: () => void;
  onLongPress: (source: EventSourceType | undefined) => void;
  onLongPressRelease: (source: EventSourceType | undefined) => void;
  onMenuAction: (itemId: number) => void;
  onForegroundEnter: () => void;
  onWearingChange: (isWearing: boolean) => void;
  onLaunchSource: (source: LaunchSource) => void;
  onImuSample: (sample: ImuSample) => void;
  onLog: (msg: string) => void;
  onBridgeStatusChange: (connected: boolean) => void;
}

export class EvenHudController {
  private bridge: EvenAppBridge | null = null;
  private pageCreated = false;
  private suspendedForExit = false;
  private imuRunning = false;
  private lastLayoutKey = "";
  private lastTextById = new Map<number, { content: string; textColor: number }>();
  private renderInFlight: Promise<void> | null = null;
  private pendingFrame: HudRenderFrame | null = null;
  private imageQueue: ImageTransferQueue;

  constructor(private readonly callbacks: HudActionCallbacks) {
    this.imageQueue = new ImageTransferQueue(
      async (containerID, containerName, imageData) => {
        if (!this.bridge || this.suspendedForExit) {
          return { ok: false, detail: "bridge-inactive" };
        }
        const res = await this.bridge.updateImageRawData(
          new ImageRawDataUpdate({ containerID, containerName, imageData })
        );
        return {
          ok: res === ImageRawDataUpdateResult.success,
          detail: String(res),
        };
      },
      (errMsg) => this.callbacks.onLog(errMsg)
    );
  }

  get isConnected(): boolean {
    return this.bridge !== null;
  }

  get isImuRunning(): boolean {
    return this.imuRunning;
  }

  /** Attach a pre-created or mocked bridge (used in unit tests). */
  attachBridge(bridge: EvenAppBridge): void {
    this.bridge = bridge;
    this.callbacks.onBridgeStatusChange(true);
    this.subscribeBridgeListeners(bridge);
  }

  private subscribeBridgeListeners(bridge: EvenAppBridge): void {
    if (typeof bridge.onLaunchSource === "function") {
      bridge.onLaunchSource((source) => {
        this.callbacks.onLog(`Launch source: ${source}`);
        this.callbacks.onLaunchSource(source);
      });
    }
    if (typeof bridge.onDeviceStatusChanged === "function") {
      bridge.onDeviceStatusChanged((status: DeviceStatus) => {
        if (typeof status?.isWearing === "boolean") {
          this.callbacks.onWearingChange(status.isWearing);
        }
      });
    }
    bridge.onEvenHubEvent((event) => this.handleEvent(event));
  }

  /**
   * Toggle opt-in IMU streaming cleanly at 1Hz (`ImuReportPace.P1000`).
   * Strictly idempotent so redundant BLE calls are avoided.
   */
  async setImuEnabled(enabled: boolean): Promise<boolean> {
    if (!this.bridge) {
      this.imuRunning = false;
      return false;
    }
    if (enabled === this.imuRunning) return true;
    try {
      const ok = Boolean(
        await this.bridge.imuControl(enabled, enabled ? ImuReportPace.P1000 : undefined)
      );
      if (ok || !enabled) {
        this.imuRunning = enabled && ok;
      }
      this.callbacks.onLog(`G2 imuControl(${enabled}, P1000) -> ${ok}`);
      return ok;
    } catch (err) {
      if (!enabled) this.imuRunning = false;
      this.callbacks.onLog(`G2 imuControl(${enabled}) error: ${String(err)}`);
      return false;
    }
  }

  /**
   * Request the official Even OS system exit confirmation dialog (mode 1).
   * Always stops opt-in IMU first and cancels pending BLE images, while keeping
   * listeners and page state intact so cancelling the Even G2 dialog never freezes the app.
   */
  async requestSystemExitConfirm(): Promise<boolean> {
    this.imageQueue.bumpEpoch(true);
    if (this.imuRunning) {
      await this.setImuEnabled(false);
    }
    if (!this.bridge) {
      this.callbacks.onLog("Exit requested in browser preview (G2 calls shutDownPageContainer(1)).");
      return false;
    }
    const ok = Boolean(await this.bridge.shutDownPageContainer(1));
    this.callbacks.onLog(`G2 shutDownPageContainer(1) -> ${ok}`);
    return ok;
  }

  async connect(timeoutMs = 3500): Promise<boolean> {
    const hasNativeHost = (): boolean => {
      if (typeof window === "undefined") return false;
      const w = window as Window & {
        flutter_inappwebview?: { callHandler?: unknown };
      };
      return typeof w.flutter_inappwebview?.callHandler === "function";
    };

    try {
      const detected = await Promise.race([
        waitForEvenAppBridge(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
      ]);
      if (!detected) {
        this.callbacks.onBridgeStatusChange(false);
        this.callbacks.onLog("Browser preview mode (EvenAppBridge not detected).");
        return false;
      }

      if (!hasNativeHost()) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      if (!hasNativeHost()) {
        this.callbacks.onBridgeStatusChange(false);
        this.callbacks.onLog("Browser preview mode (use Even App or EvenHub Simulator for G2 HUD).");
        return false;
      }

      this.bridge = detected;
      this.callbacks.onBridgeStatusChange(true);
      this.callbacks.onLog("EvenAppBridge connected (SDK 0.0.16).");
      this.subscribeBridgeListeners(detected);
      return true;
    } catch (err) {
      this.callbacks.onBridgeStatusChange(false);
      this.callbacks.onLog(`Bridge init error: ${String(err)}`);
      return false;
    }
  }

  async tryGetBridgeLocation(timeoutMs = 5000): Promise<AppLocation | null> {
    if (!this.bridge) return null;
    try {
      return await this.bridge.getAppLocation({
        accuracy: AppLocationAccuracy.Low,
        timeoutMs,
      });
    } catch {
      return null;
    }
  }

  /** Sync optional Official Glasses Widget config keys into Even App native localStorage. */
  async syncWidgetBridgeStorage(entries: Record<string, string>): Promise<void> {
    if (!this.bridge || typeof this.bridge.setLocalStorage !== "function") return;
    for (const [key, value] of Object.entries(entries)) {
      try {
        await this.bridge.setLocalStorage(key, value);
      } catch {
        // Ignore non-fatal native widget storage errors
      }
    }
  }

  /**
   * Coalesces concurrent updates, skips redundant text upgrades, and routes image tiles
   * through the serialized BLE queue with epoch cancellation.
   */
  render(frame: HudRenderFrame): void {
    if (!this.bridge || this.suspendedForExit) return;
    this.pendingFrame = frame;
    if (!this.renderInFlight) {
      this.renderInFlight = this.flushRenderQueue().finally(() => {
        this.renderInFlight = null;
      });
    }
  }

  private async flushRenderQueue(): Promise<void> {
    while (this.pendingFrame && this.bridge && !this.suspendedForExit) {
      const frame = this.pendingFrame;
      this.pendingFrame = null;
      await this.pushFrameToGlasses(frame);
    }
  }

  private async pushFrameToGlasses(frame: HudRenderFrame): Promise<void> {
    if (!this.bridge || this.suspendedForExit) return;

    const needLayoutRebuild = !this.pageCreated || frame.layoutKey !== this.lastLayoutKey;
    if (needLayoutRebuild) {
      const epoch = this.imageQueue.bumpEpoch(true);

      const textObject = frame.textBoxes.map(
        (b) =>
          new TextContainerProperty({
            xPosition: b.xPosition,
            yPosition: b.yPosition,
            width: b.width,
            height: b.height,
            containerID: b.containerID,
            containerName: b.containerName,
            zOrderIndex: b.zOrderIndex,
            content: b.content,
            textColor: b.textColor,
            isEventCapture: b.isEventCapture,
            borderWidth: b.borderWidth,
            borderColor: b.borderColor,
            borderRadius: b.borderRadius,
            paddingLength: b.paddingLength,
          })
      );

      const imageObject = frame.imageBoxes.map(
        (img) =>
          new ImageContainerProperty({
            xPosition: img.xPosition,
            yPosition: img.yPosition,
            width: img.width,
            height: img.height,
            containerID: img.containerID,
            containerName: img.containerName,
            zOrderIndex: img.zOrderIndex,
          })
      );

      const listObject = (frame.listBoxes ?? []).map(
        (lb) =>
          new ListContainerProperty({
            xPosition: lb.xPosition,
            yPosition: lb.yPosition,
            width: lb.width,
            height: lb.height,
            containerID: lb.containerID,
            containerName: lb.containerName,
            zOrderIndex: lb.zOrderIndex,
            isEventCapture: lb.isEventCapture,
            borderWidth: lb.borderWidth,
            borderColor: lb.borderColor,
            borderRadius: lb.borderRadius,
            paddingLength: lb.paddingLength,
            itemContainer: new ListItemContainerProperty({
              itemCount: lb.itemNames.length,
              itemWidth: lb.itemWidth,
              isItemSelectBorderEn: lb.isItemSelectBorderEn,
              itemName: lb.itemNames,
            }),
          })
      );

      const params = {
        containerTotalNum: frame.containerTotalNum,
        textObject,
        imageObject: imageObject.length > 0 ? imageObject : undefined,
        listObject: listObject.length > 0 ? listObject : undefined,
        menuObject: new MenuContainerProperty({
          menuItems: frame.menuItems.map(
            (m) => new MenuItemProperty({ itemID: m.itemID, itemName: m.itemName })
          ),
        }),
      };

      const validation = validateEvenHubPageContainer(params);
      if (!validation.valid) {
        this.callbacks.onLog(
          `SDK validation blocked layout: ${formatEvenHubPageContainerValidationError(validation)}`
        );
        return;
      }

      let ok = false;
      if (!this.pageCreated) {
        const res = await this.bridge.createStartUpPageContainer(
          new CreateStartUpPageContainer(params)
        );
        this.callbacks.onLog(
          `G2 startup(${frame.overlay}:${frame.page}) -> ${StartUpPageCreateResult[res] ?? res}`
        );
        if (res === StartUpPageCreateResult.success) {
          this.pageCreated = true;
          ok = true;
        } else {
          ok = Boolean(await this.bridge.rebuildPageContainer(new RebuildPageContainer(params)));
          if (ok) this.pageCreated = true;
          this.callbacks.onLog(`G2 startup-fallback rebuild -> ${ok}`);
        }
      } else {
        ok = Boolean(await this.bridge.rebuildPageContainer(new RebuildPageContainer(params)));
      }

      if (ok) {
        this.lastLayoutKey = frame.layoutKey;
        this.lastTextById.clear();
        for (const b of frame.textBoxes) {
          this.lastTextById.set(b.containerID, { content: b.content, textColor: b.textColor });
        }
        this.imageQueue.enqueue(
          frame.imageBoxes.map((img) => ({
            containerID: img.containerID,
            containerName: img.containerName,
            renderKey: img.renderKey,
            produceBytes: img.produceBytes,
          })),
          epoch
        );
      }
      return;
    }

    // Differential in-place updates: only transmit changed text containers and changed image tiles
    for (const b of frame.textBoxes) {
      const prev = this.lastTextById.get(b.containerID);
      if (!prev || prev.content !== b.content || prev.textColor !== b.textColor) {
        const ok = await this.bridge.textContainerUpgrade(
          new TextContainerUpgrade({
            containerID: b.containerID,
            containerName: b.containerName,
            contentOffset: 0,
            contentLength: b.content.length,
            content: b.content,
            textColor: b.textColor,
          })
        );
        if (ok) {
          this.lastTextById.set(b.containerID, { content: b.content, textColor: b.textColor });
        }
      }
    }

    if (frame.imageBoxes.length > 0) {
      this.imageQueue.enqueue(
        frame.imageBoxes.map((img) => ({
          containerID: img.containerID,
          containerName: img.containerName,
          renderKey: img.renderKey,
          produceBytes: img.produceBytes,
        }))
      );
    }
  }

  private handleEvent(event: EvenHubEvent): void {
    if (event.menuItemClickEvent && typeof event.menuItemClickEvent.itemID === "number") {
      this.suspendedForExit = false;
      this.callbacks.onLog(`menuItemClick itemID=${event.menuItemClickEvent.itemID}`);
      this.callbacks.onMenuAction(event.menuItemClickEvent.itemID);
      return;
    }

    // Handle opt-in IMU stream samples (1Hz)
    if (
      event.sysEvent?.eventType === OsEventTypeList.IMU_DATA_REPORT &&
      event.sysEvent.imuData
    ) {
      const d = event.sysEvent.imuData;
      if (typeof d.x === "number" && typeof d.y === "number" && typeof d.z === "number") {
        this.callbacks.onImuSample({ x: d.x, y: d.y, z: d.z });
      }
      return;
    }

    // Native SDK ListContainer events (Page 3 Daily Actions)
    if (event.listEvent) {
      this.suspendedForExit = false;
      const listEv = event.listEvent;
      const listEvType = listEv.eventType;
      const eventSource = event.sysEvent?.eventSource;

      if (
        listEvType === OsEventTypeList.DOUBLE_CLICK_EVENT ||
        event.sysEvent?.eventType === OsEventTypeList.DOUBLE_CLICK_EVENT
      ) {
        this.callbacks.onLog("G2 list input: DOUBLE_CLICK_EVENT");
        this.callbacks.onDoubleTap();
        return;
      }
      if (listEvType === OsEventTypeList.LONG_PRESS_EVENT) {
        this.callbacks.onLog("G2 list input: LONG_PRESS_EVENT");
        this.callbacks.onLongPress(eventSource);
        return;
      }
      if (listEvType === OsEventTypeList.LONG_PRESS_RELEASE_EVENT) {
        this.callbacks.onLongPressRelease(eventSource);
        return;
      }
      // Protobuf omits default 0 for CLICK_EVENT and index 0 on the wire!
      if (listEvType === undefined || listEvType === OsEventTypeList.CLICK_EVENT) {
        const idx = listEv.currentSelectItemIndex ?? 0;
        this.callbacks.onLog(`G2 list click: index=${idx} name=${listEv.currentSelectItemName ?? ""}`);
        if (this.callbacks.onListItemClick) {
          this.callbacks.onListItemClick(idx);
        } else {
          this.callbacks.onTap();
        }
        return;
      }
      // Ignore SCROLL_TOP_EVENT / SCROLL_BOTTOM_EVENT on listEvent (handled natively by G2 firmware cursor)
      return;
    }

    // Proto3 omits default 0 for CLICK_EVENT on textEvent/sysEvent.
    let evType: OsEventTypeList | undefined;
    const eventSource = event.sysEvent?.eventSource;
    if (event.textEvent) {
      evType = event.textEvent.eventType ?? event.sysEvent?.eventType ?? OsEventTypeList.CLICK_EVENT;
    } else if (event.sysEvent) {
      if (event.sysEvent.eventType !== undefined) {
        evType = event.sysEvent.eventType;
      } else if (event.sysEvent.eventSource !== undefined) {
        evType = OsEventTypeList.CLICK_EVENT;
      }
    }

    if (evType === undefined) return;

    if (evType === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
      this.suspendedForExit = false;
      this.callbacks.onForegroundEnter();
      return;
    }

    if (
      evType === OsEventTypeList.FOREGROUND_EXIT_EVENT ||
      evType === OsEventTypeList.ABNORMAL_EXIT_EVENT ||
      evType === OsEventTypeList.SYSTEM_EXIT_EVENT
    ) {
      this.imageQueue.bumpEpoch(true);
      this.suspendedForExit = true;
      this.pageCreated = false;
      this.lastLayoutKey = "";
      this.lastTextById.clear();
      if (this.imuRunning) {
        void this.setImuEnabled(false);
      }
      return;
    }

    this.suspendedForExit = false;

    this.callbacks.onLog(
      `G2 input: ${OsEventTypeList[evType] ?? evType}${eventSource !== undefined ? ` src=${EventSourceType[eventSource] ?? eventSource}` : ""}`
    );

    switch (evType) {
      case OsEventTypeList.SCROLL_BOTTOM_EVENT:
        this.callbacks.onNextPage();
        break;
      case OsEventTypeList.SCROLL_TOP_EVENT:
        this.callbacks.onPrevPage();
        break;
      case OsEventTypeList.CLICK_EVENT:
        this.callbacks.onTap();
        break;
      case OsEventTypeList.DOUBLE_CLICK_EVENT:
        this.callbacks.onDoubleTap();
        break;
      case OsEventTypeList.LONG_PRESS_EVENT:
        this.callbacks.onLongPress(eventSource);
        break;
      case OsEventTypeList.LONG_PRESS_RELEASE_EVENT:
        this.callbacks.onLongPressRelease(eventSource);
        break;
      default:
        break;
    }
  }
}

export { EventSourceType, MENU_IDS };
