import {
  AppLocationAccuracy,
  CreateStartUpPageContainer,
  MenuContainerProperty,
  MenuItemProperty,
  OsEventTypeList,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
  type AppLocation,
  type EvenAppBridge,
  type EvenHubEvent,
} from "@evenrealities/even_hub_sdk";
import { MENU_IDS, type HudRenderFrame } from "./hudFormatter";

const DISPLAY_W = 576;

export interface HudActionCallbacks {
  onNextPage: () => void;
  onPrevPage: () => void;
  onTap: () => void;
  onDoubleTap: () => void;
  onLongPress: () => void;
  onMenuAction: (itemId: number) => void;
  onForegroundEnter: () => void;
  onLog: (msg: string) => void;
  onBridgeStatusChange: (connected: boolean) => void;
}

export class EvenHudController {
  private bridge: EvenAppBridge | null = null;
  private pageCreated = false;
  private suspendedForExit = false;
  private lastLayoutKey = "";
  private lastHeader = "";
  private lastBody = "";
  private lastFooter = "";
  private lastFooterBrightness = -1;
  private renderInFlight: Promise<void> | null = null;
  private pendingFrame: HudRenderFrame | null = null;

  constructor(private readonly callbacks: HudActionCallbacks) {}

  get isConnected(): boolean {
    return this.bridge !== null;
  }

  /** Attach a pre-created or mocked bridge (used in unit tests). */
  attachBridge(bridge: EvenAppBridge): void {
    this.bridge = bridge;
    this.callbacks.onBridgeStatusChange(true);
    this.bridge.onEvenHubEvent((event) => this.handleEvent(event));
  }

  /**
   * Request the official Even OS system exit confirmation dialog (mode 1).
   * Mandatory for root-page DOUBLE_CLICK_EVENT Dev Portal compliance.
   */
  async requestSystemExitConfirm(): Promise<boolean> {
    if (!this.bridge) {
      this.callbacks.onLog("Exit requested in browser preview (G2 calls shutDownPageContainer(1)).");
      return false;
    }
    const ok = Boolean(await this.bridge.shutDownPageContainer(1));
    if (ok) {
      this.suspendedForExit = true;
      this.pageCreated = false;
      this.lastLayoutKey = "";
    }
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

      // SDK 0.0.16 resolves waitForEvenAppBridge() on DOMContentLoaded even in plain browsers.
      // Verify the Flutter WebView host handler is present before claiming G2 bridge connection.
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
      this.bridge.onEvenHubEvent((event) => this.handleEvent(event));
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

  /**
   * Coalesces concurrent updates and skips redundant bridge calls when rendered content is unchanged.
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
    while (this.pendingFrame && this.bridge) {
      const frame = this.pendingFrame;
      this.pendingFrame = null;
      await this.pushFrameToGlasses(frame);
    }
  }

  private async pushFrameToGlasses(frame: HudRenderFrame): Promise<void> {
    if (!this.bridge) return;

    const needLayoutRebuild = !this.pageCreated || frame.layoutKey !== this.lastLayoutKey;
    if (needLayoutRebuild) {
      const params = {
        containerTotalNum: 3,
        textObject: [
          new TextContainerProperty({
            xPosition: 0,
            yPosition: 0,
            width: DISPLAY_W,
            height: 36,
            containerID: 1,
            containerName: "hdr",
            content: frame.header,
            textColor: 3,
            isEventCapture: 0,
          }),
          new TextContainerProperty({
            xPosition: 0,
            yPosition: 40,
            width: DISPLAY_W,
            height: 208,
            containerID: 2,
            containerName: "body",
            content: frame.body,
            textColor: 4,
            isEventCapture: 1,
          }),
          new TextContainerProperty({
            xPosition: 0,
            yPosition: 252,
            width: DISPLAY_W,
            height: 34,
            containerID: 3,
            containerName: "foot",
            content: frame.footer,
            textColor: frame.footerBrightness,
            isEventCapture: 0,
          }),
        ],
        menuObject: new MenuContainerProperty({
          menuItems: frame.menuItems.map(
            (m) => new MenuItemProperty({ itemID: m.itemID, itemName: m.itemName })
          ),
        }),
      };

      let ok = false;
      if (!this.pageCreated) {
        const res = await this.bridge.createStartUpPageContainer(
          new CreateStartUpPageContainer(params)
        );
        this.callbacks.onLog(
          `G2 startup(${frame.viewMode}:${frame.page}) -> ${StartUpPageCreateResult[res] ?? res}`
        );
        if (res === StartUpPageCreateResult.success) {
          this.pageCreated = true;
          ok = true;
        } else {
          // If WebView reloaded while glasses already hold a startup page, fall back to rebuild.
          ok = Boolean(await this.bridge.rebuildPageContainer(new RebuildPageContainer(params)));
          if (ok) this.pageCreated = true;
          this.callbacks.onLog(`G2 startup-fallback rebuild -> ${ok}`);
        }
      } else {
        ok = Boolean(await this.bridge.rebuildPageContainer(new RebuildPageContainer(params)));
      }

      if (ok) {
        this.lastLayoutKey = frame.layoutKey;
        this.lastHeader = frame.header;
        this.lastBody = frame.body;
        this.lastFooter = frame.footer;
        this.lastFooterBrightness = frame.footerBrightness;
      }
      return;
    }

    // In-place differential container upgrades: only transmit containers whose content changed.
    if (frame.header !== this.lastHeader) {
      const ok = await this.bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 1,
          containerName: "hdr",
          contentOffset: 0,
          contentLength: frame.header.length,
          content: frame.header,
          textColor: 3,
        })
      );
      if (ok) this.lastHeader = frame.header;
    }

    if (frame.body !== this.lastBody) {
      const ok = await this.bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 2,
          containerName: "body",
          contentOffset: 0,
          contentLength: frame.body.length,
          content: frame.body,
          textColor: 4,
        })
      );
      if (ok) this.lastBody = frame.body;
    }

    if (frame.footer !== this.lastFooter || frame.footerBrightness !== this.lastFooterBrightness) {
      const ok = await this.bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 3,
          containerName: "foot",
          contentOffset: 0,
          contentLength: frame.footer.length,
          content: frame.footer,
          textColor: frame.footerBrightness,
        })
      );
      if (ok) {
        this.lastFooter = frame.footer;
        this.lastFooterBrightness = frame.footerBrightness;
      }
    }
  }

  private handleEvent(event: EvenHubEvent): void {
    if (event.menuItemClickEvent && typeof event.menuItemClickEvent.itemID === "number") {
      this.callbacks.onLog(`menuItemClick itemID=${event.menuItemClickEvent.itemID}`);
      this.callbacks.onMenuAction(event.menuItemClickEvent.itemID);
      return;
    }

    // Proto3 omits default 0 for CLICK_EVENT on textEvent/sysEvent.
    let evType: OsEventTypeList | undefined;
    if (event.textEvent) {
      evType = event.textEvent.eventType ?? OsEventTypeList.CLICK_EVENT;
    } else if (event.sysEvent) {
      if (event.sysEvent.eventType !== undefined) {
        evType = event.sysEvent.eventType;
      } else if (event.sysEvent.eventSource !== undefined) {
        evType = OsEventTypeList.CLICK_EVENT;
      }
    } else if (event.listEvent) {
      evType = event.listEvent.eventType ?? OsEventTypeList.CLICK_EVENT;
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
      evType === OsEventTypeList.SYSTEM_EXIT_EVENT ||
      evType === OsEventTypeList.IMU_DATA_REPORT ||
      evType === OsEventTypeList.LONG_PRESS_RELEASE_EVENT
    ) {
      return;
    }

    this.callbacks.onLog(`G2 input: ${OsEventTypeList[evType] ?? evType}`);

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
        this.callbacks.onLongPress();
        break;
      default:
        break;
    }
  }
}

export { MENU_IDS };
