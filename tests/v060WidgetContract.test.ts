import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { utf8ByteLength } from "@evenrealities/even_hub_sdk";
import { EvenHudController } from "../src/hudController";
import workerHandler from "../worker/src/index";
import {
  buildWidgetPayload,
  estimateLvglWidthPx,
  getWidgetCityLabel,
  resolveCityPreset,
  SUPPORTED_WIDGET_LANGS,
  type RawOpenMeteoAir,
  type RawOpenMeteoForecast,
  type WidgetResponsePayload,
} from "../worker/src/widgetPayload";

const ROOT = path.resolve(import.meta.dirname, "..");
const WORKER_URL = "https://daylight-cue-widget-proxy.ximanuki-qota.workers.dev/api/widget";

interface BoxRect {
  containerID: number;
  containerName: string;
  xPosition: number;
  yPosition: number;
  width: number;
  height: number;
  content?: string;
  textColor?: number;
  [k: string]: unknown;
}

interface LayoutView {
  containerTotalNum: number;
  imageObject: BoxRect[];
  textObject: BoxRect[];
}

function decodeAndValidateMonochromePng(
  b64: string,
  expectedW: number,
  expectedH: number
): { width: number; height: number; bytes: number; litPixels: number; nonGrayPixels: number } {
  expect(b64.startsWith("iVBORw0KGgo"), "PNG base64 must start with raw iVBORw0KGgo header").toBe(true);
  expect(b64.includes("data:"), "PNG base64 must not contain data: URI prefix").toBe(false);

  const buf = Buffer.from(b64, "base64");
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < sig.length; i++) {
    expect(buf[i]).toBe(sig[i]);
  }

  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf[24];
  const colorType = buf[25];

  expect(width).toBe(expectedW);
  expect(height).toBe(expectedH);
  expect(bitDepth).toBe(8);
  expect(colorType).toBe(6);

  let off = 8;
  const idats: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.subarray(off + 4, off + 8).toString("ascii");
    if (type === "IDAT") {
      idats.push(buf.subarray(off + 8, off + 8 + len));
    }
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  expect(raw.length).toBe(height * (1 + width * 4));

  let litPixels = 0;
  let nonGrayPixels = 0;
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    expect(raw[rowStart]).toBe(0);
    for (let x = 0; x < width; x++) {
      const p = rowStart + 1 + x * 4;
      const r = raw[p];
      const g = raw[p + 1];
      const b = raw[p + 2];
      const a = raw[p + 3];
      if (a > 0) litPixels++;
      if (!(r === g && g === b)) nonGrayPixels++;
    }
  }

  expect(nonGrayPixels).toBe(0);
  expect(litPixels).toBeGreaterThan(0);
  return { width, height, bytes: buf.length, litPixels, nonGrayPixels };
}

function rectsOverlap(a: BoxRect, b: BoxRect): boolean {
  return !(
    a.xPosition + a.width <= b.xPosition ||
    b.xPosition + b.width <= a.xPosition ||
    a.yPosition + a.height <= b.yPosition ||
    b.yPosition + b.height <= a.yPosition
  );
}

describe("v0.6.0 Official Even G2 Dashboard Widget Real-Device Contract", () => {
  it("enforces strict real-device layout.json rules (0 static image, 0 isEventCapture, 0 localStorage, empty contents, disjoint bounded grid)", () => {
    const rawLayout = fs.readFileSync(path.join(ROOT, "public/widget/layout.json"), "utf8");
    expect(rawLayout).not.toContain("isEventCapture");
    expect(rawLayout).not.toContain("localStorage");
    expect(rawLayout).not.toMatch(/"image"\s*:/);
    expect(rawLayout).not.toMatch(/\.png|\.jpg|\.svg/i);
    expect(fs.existsSync(path.join(ROOT, "public/widget/sun_arc.png"))).toBe(false);

    const layout = JSON.parse(rawLayout) as { card: LayoutView; expanded: LayoutView };
    const checks: Array<{ name: string; view: LayoutView; maxW: number; maxH: number }> = [
      { name: "card", view: layout.card, maxW: 352, maxH: 288 },
      { name: "expanded", view: layout.expanded, maxW: 576, maxH: 288 },
    ];

    for (const { name, view, maxW, maxH } of checks) {
      expect(view.textObject.length, `${name} textObject <= 8`).toBeLessThanOrEqual(8);
      expect(view.imageObject.length, `${name} imageObject <= 4`).toBeLessThanOrEqual(4);
      expect(view.containerTotalNum, `${name} containerTotalNum exact`).toBe(
        view.textObject.length + view.imageObject.length
      );

      for (const t of view.textObject) {
        expect(t.content, `${name}.${t.containerName} initial content empty`).toBe("");
        expect(utf8ByteLength(t.content ?? "")).toBeLessThanOrEqual(32);
        expect(t.xPosition).toBeGreaterThanOrEqual(0);
        expect(t.yPosition).toBeGreaterThanOrEqual(0);
        expect(t.xPosition + t.width, `${name}.${t.containerName} x+w <= ${maxW}`).toBeLessThanOrEqual(maxW);
        expect(t.yPosition + t.height, `${name}.${t.containerName} y+h <= ${maxH}`).toBeLessThanOrEqual(maxH);
      }

      for (const img of view.imageObject) {
        expect("image" in img).toBe(false);
        expect(img.width, `${name}.${img.containerName} width in [20..100]`).toBeGreaterThanOrEqual(20);
        expect(img.width).toBeLessThanOrEqual(100);
        expect(img.height, `${name}.${img.containerName} height in [20..100]`).toBeGreaterThanOrEqual(20);
        expect(img.height).toBeLessThanOrEqual(100);
        expect(img.xPosition + img.width).toBeLessThanOrEqual(maxW);
        expect(img.yPosition + img.height).toBeLessThanOrEqual(maxH);
      }

      const allBoxes = [...view.imageObject, ...view.textObject];
      for (let i = 0; i < allBoxes.length; i++) {
        for (let j = i + 1; j < allBoxes.length; j++) {
          expect(
            rectsOverlap(allBoxes[i], allBoxes[j]),
            `${name} overlap: ${allBoxes[i].containerName} vs ${allBoxes[j].containerName}`
          ).toBe(false);
        }
      }
    }
  });

  it("enforces strict manifest.json contract (0 template/values/{...}, 1:1 direct from bindings, 0 required config, synced intervals & endpoint)", () => {
    const rawManifest = fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8");
    const manifest = JSON.parse(rawManifest);
    const layout = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/layout.json"), "utf8")) as {
      card: LayoutView;
      expanded: LayoutView;
    };

    expect(manifest.layout).toBe("layout.json");
    expect(manifest.icon).toBe("icon.png");
    expect(manifest.interval?.seconds).toBe(manifest.data.interval);
    expect(Number.isInteger(manifest.data.interval)).toBe(true);
    expect(manifest.data.interval).toBeGreaterThanOrEqual(60);
    expect(manifest.data.endpoint).toBe(WORKER_URL);
    expect(manifest.data.request.url).toBe(WORKER_URL);

    // Zero required config fields (prevents "needs setup" gate on Even G2)
    for (const [k, cfg] of Object.entries(manifest.config as Record<string, { required?: boolean }>)) {
      expect(cfg.required, `config.${k} must not be required`).not.toBe(true);
    }

    // Zero template / values / {...} in bindings
    const bindingsJson = JSON.stringify(manifest.bindings);
    expect(bindingsJson).not.toContain('"template"');
    expect(bindingsJson).not.toContain('"values"');
    expect(bindingsJson).not.toMatch(/\{[a-zA-Z0-9_.]+\}/);

    const layoutNames = new Set<string>([
      ...layout.card.imageObject.map((c) => c.containerName),
      ...layout.card.textObject.map((c) => c.containerName),
      ...layout.expanded.imageObject.map((c) => c.containerName),
      ...layout.expanded.textObject.map((c) => c.containerName),
    ]);
    const bindingNames = new Set<string>(Object.keys(manifest.bindings));
    expect(bindingNames).toEqual(layoutNames);

    const responseMapKeys = new Set<string>(Object.keys(manifest.data.responseMap));
    for (const [target, expr] of Object.entries(manifest.bindings as Record<string, Record<string, unknown>>)) {
      expect(Object.keys(expr), `binding ${target} must only have 'from'`).toEqual(["from"]);
      const from = String(expr.from);
      expect(from.startsWith("data."), `binding ${target} must reference data.*`).toBe(true);
      expect(responseMapKeys.has(from.slice(5)), `responseMap missing ${from}`).toBe(true);
    }

    // Icon is valid 24x24 pure monochrome PNG
    const iconBuf = fs.readFileSync(path.join(ROOT, "public/widget/icon.png"));
    expect(iconBuf.readUInt32BE(16)).toBe(24);
    expect(iconBuf.readUInt32BE(20)).toBe(24);
  });

  it("decodes every base64 PNG in defaultData.response and fixture.json with exact dimensions and non_gray_pixels === 0", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));
    const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/fixture.json"), "utf8"));

    for (const [label, payload] of [
      ["defaultData.response", manifest.defaultData.response as WidgetResponsePayload],
      ["fixture.response", fixture.response as WidgetResponsePayload],
    ] as const) {
      expect(Buffer.byteLength(JSON.stringify(payload), "utf8"), `${label} <= 256KB`).toBeLessThanOrEqual(256 * 1024);
      decodeAndValidateMonochromePng(payload.images.solarArc, 100, 64);
      decodeAndValidateMonochromePng(payload.images.baroSpark, 100, 44);
      decodeAndValidateMonochromePng(payload.images.ruleV, 20, 100);
    }
  });

  it("validates all 8 languages, cultural time units, zero NaN/undefined/{...}, and LVGL width/line budgets across extreme states", () => {
    const layout = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/layout.json"), "utf8")) as {
      card: LayoutView;
      expanded: LayoutView;
    };
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));

    const widthByDisplayKey = new Map<string, { w: number; h: number }>();
    const allTexts = [...layout.card.textObject, ...layout.expanded.textObject];
    for (const t of allTexts) {
      const bindFrom = String(manifest.bindings[t.containerName].from).slice(5);
      const jsonPath = String(manifest.data.responseMap[bindFrom]);
      const displayKey = jsonPath.replace(/^\$\.display\./, "");
      widthByDisplayKey.set(displayKey, { w: t.width, h: t.height });
    }

    const nowDayMs = Date.UTC(2026, 11, 11, 5, 16, 0); // 14:16 JST daytime
    const nowNightMs = Date.UTC(2026, 11, 11, 11, 10, 0); // 20:10 JST nighttime
    const rise = Math.floor(Date.UTC(2026, 11, 10, 21, 38, 0) / 1000);
    const set = Math.floor(Date.UTC(2026, 11, 11, 7, 28, 0) / 1000);

    const dropForecast: RawOpenMeteoForecast = {
      utc_offset_seconds: 9 * 3600,
      timezone_abbreviation: "GMT+9",
      current: { time: Math.floor(nowDayMs / 1000), cloud_cover: 82, uv_index: 11.4, surface_pressure: 1006.2 },
      hourly: {
        time: Array.from({ length: 13 }, (_, i) => Math.floor(nowDayMs / 1000) - (12 - i) * 3600),
        surface_pressure: [1014.0, 1013.6, 1013.1, 1012.7, 1012.2, 1011.8, 1011.5, 1010.9, 1010.3, 1009.6, 1008.7, 1007.4, 1006.2],
      },
      daily: { sunrise: [rise - 86400, rise, rise + 86400], sunset: [set - 86400, set, set + 86400] },
    };
    const highAir: RawOpenMeteoAir = {
      current: { time: Math.floor(nowDayMs / 1000), us_aqi: 158, pm2_5: 157.7 },
    };

    const bannedJa = /頁|締切|集中ブロック|夜間リラックス|星座|\bBRK\b|\bFOC\b|光学呼吸|実行\/\+1/;
    const emojiRe = /[\uD800-\uDFFF\u2600-\u27BF]/;

    for (const lang of SUPPORTED_WIDGET_LANGS) {
      for (const cityId of ["tokyo", "san-francisco"] as const) {
        for (const nowMs of [nowDayMs, nowNightMs]) {
          const preset = resolveCityPreset(cityId);
          const payload = buildWidgetPayload({
            lang,
            cityLabel: getWidgetCityLabel(preset, lang),
            lat: preset.latitude,
            lon: preset.longitude,
            nowMs,
            forecast: dropForecast,
            air: highAir,
          });

          const rawJson = JSON.stringify(payload);
          expect(Buffer.byteLength(rawJson, "utf8")).toBeLessThanOrEqual(256 * 1024);
          expect(Buffer.byteLength(rawJson, "utf8")).toBeLessThan(12 * 1024);
          expect(rawJson).not.toMatch(/\bNaN\b|\bundefined\b|\{[a-zA-Z0-9_.]+\}/);

          // Verify cultural time units
          if (lang === "ja") {
            expect(payload.display.expDayHero).toMatch(/時間|分/);
            expect(payload.display.expEnvLbl).toContain("3/6時間");
            expect(rawJson).not.toMatch(bannedJa);
          } else if (lang === "zh") {
            expect(payload.display.expDayHero).toMatch(/小时|分/);
            expect(payload.display.expEnvLbl).toContain("3/6小时");
          } else if (lang === "ko") {
            expect(payload.display.expDayHero).toMatch(/시간|분/);
            expect(payload.display.expEnvLbl).toContain("3/6시간");
          } else {
            expect(payload.display.expDayHero).toMatch(/[hm]/);
            expect(payload.display.expEnvLbl).toContain("3h / 6h");
          }

          // Verify zero wrapping / clipping in LVGL 20px / 28px line-height
          for (const [key, text] of Object.entries(payload.display)) {
            expect(text, `${lang}.${key} emoji`).not.toMatch(emojiRe);
            const box = widthByDisplayKey.get(key);
            expect(box, `Missing layout box for ${key}`).toBeDefined();
            const lines = text.split("\n");
            expect(
              lines.length * 28,
              `${lang}.${key} height overflow (${lines.length} lines in ${box!.h}px)`
            ).toBeLessThanOrEqual(box!.h + 2);
            for (const line of lines) {
              expect(
                estimateLvglWidthPx(line),
                `${lang}.${key} line too wide (${estimateLvglWidthPx(line)}px > ${box!.w - 6}px): "${line}"`
              ).toBeLessThanOrEqual(box!.w - 6);
            }
          }

          // Verify dynamic PNGs (daytime sun & nighttime crescent moon + DROP_ALERT sparkline)
          decodeAndValidateMonochromePng(payload.images.solarArc, 100, 64);
          decodeAndValidateMonochromePng(payload.images.baroSpark, 100, 44);
          decodeAndValidateMonochromePng(payload.images.ruleV, 20, 100);
        }
      }
    }
  });

  it("returns HTTP 200 safe fallback JSON with valid monochrome PNGs when upstream Open-Meteo fails", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Simulated upstream outage")) as unknown as typeof fetch;
    try {
      const res = await workerHandler.fetch(new Request(`${WORKER_URL}?lang=ja&city=tokyo`), {});
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Cache")).toBe("FALLBACK");
      const json = (await res.json()) as WidgetResponsePayload;
      expect(json.meta.offline).toBe(true);
      expect(json.display.expCue).toContain("オフライン");
      decodeAndValidateMonochromePng(json.images.solarArc, 100, 64);
      decodeAndValidateMonochromePng(json.images.baroSpark, 100, 44);
      decodeAndValidateMonochromePng(json.images.ruleV, 20, 100);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("syncs optional widget keys to EvenAppBridge native localStorage when connected", async () => {
    const stored = new Map<string, string>();
    const setLocalStorage = vi.fn(async (k: string, v: string) => {
      stored.set(k, v);
      return true;
    });
    const controller = new EvenHudController({
      onNextPage: vi.fn(),
      onPrevPage: vi.fn(),
      onTap: vi.fn(),
      onDoubleTap: vi.fn(),
      onLongPress: vi.fn(),
      onLongPressRelease: vi.fn(),
      onMenuAction: vi.fn(),
      onForegroundEnter: vi.fn(),
      onWearingChange: vi.fn(),
      onLaunchSource: vi.fn(),
      onImuSample: vi.fn(),
      onLog: vi.fn(),
      onBridgeStatusChange: vi.fn(),
    });
    controller.attachBridge({
      onEvenHubEvent: vi.fn(() => () => {}),
      setLocalStorage,
    } as any);

    await controller.syncWidgetBridgeStorage({
      edc_language: "ja",
      edc_widget_city_id: "tokyo",
      edc_widget_lat: "35.6762",
      edc_widget_lon: "139.6503",
    });

    expect(setLocalStorage).toHaveBeenCalledTimes(4);
    expect(stored.get("edc_language")).toBe("ja");
    expect(stored.get("edc_widget_city_id")).toBe("tokyo");
  });
});
