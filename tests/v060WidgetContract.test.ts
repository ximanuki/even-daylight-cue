import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { utf8ByteLength } from "@evenrealities/even_hub_sdk";
import { EvenHudController } from "../src/hudController";
import workerHandler, {
  resetOriginRateLimitForTests,
  resolveRequestParams,
  resolveWidgetLang,
  sanitizeIanaTimeZone,
  type CfRequestGeo,
} from "../worker/src/index";
import {
  buildWidgetPayload,
  estimateLvglWidthPx,
  getWidgetCityLabel,
  mapCountryToWidgetLang,
  normalizeExplicitWidgetLang,
  parseAcceptLanguage,
  selectSolarDay,
  SUPPORTED_WIDGET_LANGS,
  WIDGET_CITY_PRESETS,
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

function decodeMonochromePng(
  b64: string,
  expectedW: number,
  expectedH: number
): {
  width: number;
  height: number;
  bytes: number;
  litPixels: number;
  nonGrayPixels: number;
  rgba: Uint8Array;
} {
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
  const idats: Uint8Array[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.subarray(off + 4, off + 8).toString("ascii");
    if (type === "IDAT") {
      idats.push(new Uint8Array(buf.buffer, buf.byteOffset + off + 8, len));
    }
    off += 12 + len;
  }
  const raw = zlib.inflateSync(new Uint8Array(Buffer.concat(idats)));
  expect(raw.length).toBe(height * (1 + width * 4));

  const rgba = new Uint8Array(width * height * 4);
  let litPixels = 0;
  let nonGrayPixels = 0;
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    expect(raw[rowStart]).toBe(0);
    for (let x = 0; x < width; x++) {
      const p = rowStart + 1 + x * 4;
      const dst = (y * width + x) * 4;
      const r = raw[p];
      const g = raw[p + 1];
      const b = raw[p + 2];
      const a = raw[p + 3];
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = a;
      if (a > 0) litPixels++;
      if (!(r === g && g === b)) nonGrayPixels++;
    }
  }

  expect(nonGrayPixels).toBe(0);
  expect(litPixels).toBeGreaterThan(0);
  return { width, height, bytes: buf.length, litPixels, nonGrayPixels, rgba };
}

function rectsOverlap(a: BoxRect, b: BoxRect): boolean {
  return !(
    a.xPosition + a.width <= b.xPosition ||
    b.xPosition + b.width <= a.xPosition ||
    a.yPosition + a.height <= b.yPosition ||
    b.yPosition + b.height <= a.yPosition
  );
}

describe("v0.6.0 Official Even G2 Dashboard Widget Real-Device Contract (Pass 2)", () => {
  afterEach(() => {
    resetOriginRateLimitForTests();
    vi.restoreAllMocks();
  });

  it("enforces strict layout.json rules, pixel column alignment, centered ruleV, and symmetric luminance hierarchy", () => {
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
        expect(img.width).toBeGreaterThanOrEqual(20);
        expect(img.width).toBeLessThanOrEqual(100);
        expect(img.height).toBeGreaterThanOrEqual(20);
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

    // Strict Pass 2 vertical column alignment & luminance symmetry
    const byName = (arr: BoxRect[], n: string) => arr.find((c) => c.containerName === n)!;
    const cHero = byName(layout.card.textObject, "w_card_hero");
    const cBaro = byName(layout.card.textObject, "w_card_baro");
    const cVal = byName(layout.card.textObject, "w_card_col_val");
    expect(cHero.xPosition).toBe(cBaro.xPosition);
    expect(cVal.xPosition).toBe(cHero.xPosition);
    expect(cHero.textColor).toBe(4);
    expect(cBaro.textColor).toBe(4);
    expect(cVal.textColor).toBe(3);

    const eDayHero = byName(layout.expanded.textObject, "w_exp_day_hero");
    const eDayVal = byName(layout.expanded.textObject, "w_exp_day_val");
    const eEnvHero = byName(layout.expanded.textObject, "w_exp_env_hero");
    const eEnvVal = byName(layout.expanded.textObject, "w_exp_env_val");
    const eRuleV = byName(layout.expanded.imageObject, "w_exp_rulev");
    expect(eDayHero.xPosition).toBe(eDayVal.xPosition);
    expect(eEnvHero.xPosition).toBe(eEnvVal.xPosition);
    expect(eRuleV.yPosition).toBe(122);
    expect(eDayHero.textColor).toBe(4);
    expect(eEnvHero.textColor).toBe(4);
    expect(eDayVal.textColor).toBe(3);
    expect(eEnvVal.textColor).toBe(3);
  });

  it("enforces strict manifest.json contract (0 template/values/{...}, 18 direct from bindings, 0 required config)", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));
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

    for (const [k, cfg] of Object.entries(manifest.config as Record<string, { required?: boolean }>)) {
      expect(cfg.required, `config.${k} must not be required`).not.toBe(true);
    }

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
    expect(new Set<string>(Object.keys(manifest.bindings))).toEqual(layoutNames);
    expect(Object.keys(manifest.bindings).length).toBe(18);

    const responseMapKeys = new Set<string>(Object.keys(manifest.data.responseMap));
    for (const [target, expr] of Object.entries(manifest.bindings as Record<string, Record<string, unknown>>)) {
      expect(Object.keys(expr), `binding ${target} must only have 'from'`).toEqual(["from"]);
      const from = String(expr.from);
      expect(from.startsWith("data.")).toBe(true);
      expect(responseMapKeys.has(from.slice(5))).toBe(true);
    }

    const iconBuf = fs.readFileSync(path.join(ROOT, "public/widget/icon.png"));
    expect(iconBuf.readUInt32BE(16)).toBe(24);
    expect(iconBuf.readUInt32BE(20)).toBe(24);
  });

  it("decodes every base64 PNG in defaultData.response and fixture.json with exact dimensions and non_gray_pixels === 0", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));
    const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/fixture.json"), "utf8"));

    for (const payload of [
      manifest.defaultData.response as WidgetResponsePayload,
      fixture.response as WidgetResponsePayload,
    ]) {
      expect(Buffer.byteLength(JSON.stringify(payload), "utf8")).toBeLessThanOrEqual(256 * 1024);
      decodeMonochromePng(payload.images.solarArc, 100, 64);
      decodeMonochromePng(payload.images.baroSpark, 100, 44);
      decodeMonochromePng(payload.images.ruleV, 20, 100);
    }
  });

  it("validates 1,536 patterns (8 langs x 8 cities x 6 diurnal phases x 4 env states) for zero overflow, semantic purity, and full diacritics", () => {
    const layout = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/layout.json"), "utf8")) as {
      card: LayoutView;
      expanded: LayoutView;
    };
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));

    const boxByDisplayKey = new Map<string, { w: number; h: number }>();
    for (const t of [...layout.card.textObject, ...layout.expanded.textObject]) {
      const bindFrom = String(manifest.bindings[t.containerName].from).slice(5);
      const displayKey = String(manifest.data.responseMap[bindFrom]).replace(/^\$\.display\./, "");
      boxByDisplayKey.set(displayKey, { w: t.width, h: t.height });
    }

    const bannedJa = /頁|締切|集中ブロック|夜間リラックス|星座|\bBRK\b|\bFOC\b|光学呼吸|実行\/\+1/;
    const emojiRe = /[\uD800-\uDFFF\u2600-\u27BF]/;

    // 6 diurnal local hours (pre-dawn, morning light, deep peak, caf window, sunset approach, night)
    const localHours = [5.5, 7.25, 10.5, 13.0, 15.1, 20.25];
    const envStates: Array<{
      name: string;
      cloud: number;
      uv: number;
      hpa: number;
      series: number[];
      aqi: number;
      pm25: number;
    }> = [
      {
        name: "clear-stable",
        cloud: 12,
        uv: 5.4,
        hpa: 1018.2,
        series: [1018.0, 1018.1, 1018.2, 1018.1, 1018.2, 1018.3, 1018.2, 1018.1, 1018.2, 1018.2, 1018.1, 1018.2, 1018.2],
        aqi: 28,
        pm25: 6.2,
      },
      {
        name: "drop-alert-extreme",
        cloud: 88,
        uv: 11.4,
        hpa: 1004.2,
        series: [1014.0, 1013.6, 1013.1, 1012.7, 1012.2, 1011.8, 1011.2, 1010.4, 1009.5, 1008.4, 1007.2, 1005.8, 1004.2],
        aqi: 162,
        pm25: 157.7,
      },
      {
        name: "watch-moderate",
        cloud: 58,
        uv: 2.6,
        hpa: 1011.5,
        series: [1015.4, 1015.1, 1014.9, 1014.6, 1014.5, 1014.3, 1014.6, 1014.1, 1013.6, 1013.2, 1012.7, 1012.0, 1011.5],
        aqi: 67,
        pm25: 24.5,
      },
      {
        name: "rising-overcast",
        cloud: 94,
        uv: 0.0,
        hpa: 1022.8,
        series: [1016.2, 1016.7, 1017.2, 1017.8, 1018.3, 1018.9, 1019.4, 1019.9, 1020.4, 1020.9, 1021.5, 1022.1, 1022.8],
        aqi: 44,
        pm25: 11.1,
      },
    ];

    let totalPatterns = 0;
    const baseLocalDayUtcMs = Date.UTC(2026, 11, 11, 0, 0, 0);

    for (const lang of SUPPORTED_WIDGET_LANGS) {
      for (const preset of WIDGET_CITY_PRESETS) {
        const offSec = preset.utcOffsetFallbackSec;
        const dayMidnightUtcMs = baseLocalDayUtcMs - offSec * 1000;
        const riseSec = Math.floor((dayMidnightUtcMs + 6 * 3600_000 + 40 * 60_000) / 1000);
        const setSec = Math.floor((dayMidnightUtcMs + 16 * 3600_000 + 28 * 60_000) / 1000);

        for (const hr of localHours) {
          const nowMs = dayMidnightUtcMs + Math.round(hr * 3600_000);
          const nowSec = Math.floor(nowMs / 1000);

          for (const env of envStates) {
            totalPatterns++;
            const forecast: RawOpenMeteoForecast = {
              utc_offset_seconds: offSec,
              timezone_abbreviation: offSec === 0 ? "UTC" : `GMT${offSec > 0 ? "+" : ""}${Math.round(offSec / 3600)}`,
              current: {
                time: nowSec,
                cloud_cover: env.cloud,
                uv_index: env.uv,
                surface_pressure: env.hpa,
              },
              hourly: {
                time: Array.from({ length: 13 }, (_, i) => nowSec - (12 - i) * 3600),
                surface_pressure: env.series,
              },
              daily: {
                sunrise: [riseSec - 86400, riseSec, riseSec + 86400],
                sunset: [setSec - 86400, setSec, setSec + 86400],
              },
            };
            const air: RawOpenMeteoAir = {
              current: { time: nowSec, us_aqi: env.aqi, pm2_5: env.pm25 },
            };

            const payload = buildWidgetPayload({
              lang,
              cityLabel: getWidgetCityLabel(preset, lang),
              lat: preset.latitude,
              lon: preset.longitude,
              nowMs,
              forecast,
              air,
            });

            // v0.7.0 Card bottom 3 rows: Air verdict, UV & Wind, Sunset/Sunrise (zero jargon!)
            const cardVals = payload.display.cardColVal.split("\n");
            expect(cardVals).toHaveLength(3);
            const cardLbls = payload.display.cardColLbl.split("\n");
            expect(cardLbls).toHaveLength(3);

            // Expanded 4 rows per pane + explicit pressure delta label (never bare 3/6時間)
            const expDayLbls = payload.display.expDayLbl.split("\n");
            const expDayVals = payload.display.expDayVal.split("\n");
            expect(expDayLbls).toHaveLength(4);
            expect(expDayVals).toHaveLength(4);
            const expEnvLbls = payload.display.expEnvLbl.split("\n");
            const expEnvVals = payload.display.expEnvVal.split("\n");
            expect(expEnvLbls).toHaveLength(4);
            expect(expEnvVals).toHaveLength(4);
            expect(expEnvLbls[3]).not.toBe("3/6時間");

            // Zero NaN/undefined/{...}/emoji/jargon and strict LVGL width/height budgets
            for (const [key, text] of Object.entries(payload.display)) {
              expect(text).not.toMatch(/\bNaN\b|\bundefined\b|\{[a-zA-Z0-9_.]+\}/);
              expect(text).not.toMatch(emojiRe);
              expect(text, `Forbidden jargon token in ${lang}/${key}: "${text}"`).not.toMatch(
                /\bAQI\b|\bPM2\.5\b|ug\/m3|集中帯|3\/6時間/
              );
              if (lang === "ja") {
                expect(text).not.toMatch(bannedJa);
              }
              const box = boxByDisplayKey.get(key)!;
              const lines = text.split("\n");
              expect(lines.length * 28, `${lang}/${preset.id}/${key} height`).toBeLessThanOrEqual(box.h + 2);
              for (const line of lines) {
                expect(
                  estimateLvglWidthPx(line),
                  `${lang}/${preset.id}/${hr}h/${env.name}/${key} width > ${box.w - 6}: "${line}"`
                ).toBeLessThanOrEqual(box.w - 6);
              }
            }
          }
        }
      }
    }

    expect(totalPatterns).toBe(1536);

    // Spot-check accurate diacritics, Japan-safe air verdicts, and natural everyday copy across all 8 languages
    const checkLang = (
      lang: (typeof SUPPORTED_WIDGET_LANGS)[number],
      hr: number,
      hpaDelta = -1.7,
      aqi = 67,
      pm25 = 18.2
    ) => {
      const offSec = 9 * 3600;
      const dayMidnightUtcMs = baseLocalDayUtcMs - offSec * 1000;
      const riseSec = Math.floor((dayMidnightUtcMs + 6 * 3600_000 + 40 * 60_000) / 1000);
      const setSec = Math.floor((dayMidnightUtcMs + 16 * 3600_000 + 28 * 60_000) / 1000);
      const nowMs = dayMidnightUtcMs + Math.round(hr * 3600_000);
      const nowSec = Math.floor(nowMs / 1000);
      return buildWidgetPayload({
        lang,
        cityLabel: getWidgetCityLabel(WIDGET_CITY_PRESETS[0], lang),
        lat: 35.7,
        lon: 139.7,
        nowMs,
        forecast: {
          utc_offset_seconds: offSec,
          timezone_abbreviation: "GMT+9",
          current: {
            time: nowSec,
            temperature_2m: 14,
            apparent_temperature: 12,
            relative_humidity_2m: 42,
            weather_code: 3,
            cloud_cover: 60,
            uv_index: 1.2,
            surface_pressure: 1011.5,
            wind_speed_10m: 8,
            precipitation_probability: 10,
          },
          hourly: {
            time: [nowSec - 6 * 3600, nowSec - 3 * 3600, nowSec],
            surface_pressure: [1011.5 - hpaDelta * 1.5, 1011.5 - hpaDelta, 1011.5],
            precipitation_probability: [10, 10, 10],
          },
          daily: {
            sunrise: [riseSec - 86400, riseSec, riseSec + 86400],
            sunset: [setSec - 86400, setSec, setSec + 86400],
            temperature_2m_max: [16, 17, 15],
            temperature_2m_min: [7, 8, 6],
          },
        },
        air: { current: { time: nowSec, us_aqi: aqi, pm2_5: pm25 } },
      });
    };

    const jaNight = checkLang("ja", 20);
    expect(jaNight.display.cardHdr).toContain("今日の環境");
    expect(jaNight.display.cardColLbl).toContain("日の出");
    expect(jaNight.display.expEnvLbl).toContain("気圧変化");
    expect(jaNight.display.expEnvHero).toContain("低下注意");

    const frNight = checkLang("fr", 20, 0);
    expect(frNight.display.cardHdr).toContain("MÉTÉO");
    expect(frNight.display.cardBaro).toContain("Humidité");
    expect(frNight.display.expCue).toContain("Soirée calme");

    const esMorning = checkLang("es", 7.2, 0);
    expect(esMorning.display.cardBaro).toContain("Presión");
    expect(esMorning.display.expDayLbl).toContain("Máx / Mín");

    const deNight = checkLang("de", 20, 0);
    expect(deNight.display.cardHero).toContain("Bewölkt");
    expect(deNight.display.expEnvVal).toContain("Mäßig");

    const itNight = checkLang("it", 20, 0);
    expect(itNight.display.cardBaro).toContain("Umidità");
    expect(itNight.display.expCue).toContain("Sera calma");

    const zhNight = checkLang("zh", 20, 0);
    expect(zhNight.display.expEnvLbl).toContain("气压变化");
    expect(zhNight.display.cardHdr).toContain("今日环境");

    const koNight = checkLang("ko", 20, 0);
    expect(koNight.display.expEnvLbl).toContain("기압변화");
    expect(koNight.display.cardHdr).toContain("오늘 환경");

    const enNight = checkLang("en", 20, 0);
    expect(enNight.display.cardHero).toContain("14°C (Feels 12°)");
    expect(enNight.display.expEnvVal).toContain("Fair");
  });

  it("selects upcoming solar day and renders crescent moon on the LEFT at pre-dawn (05:30 JST)", () => {
    const offSec = 9 * 3600;
    // Dec 12, 2026 05:30 JST = Dec 11, 2026 20:30 UTC
    const nowMs = Date.UTC(2026, 11, 11, 20, 30, 0);
    // Yesterday Dec 11 sunrise 06:39 JST, Today Dec 12 sunrise 06:42 JST, Tomorrow Dec 13 sunrise 06:43 JST
    const dec11Rise = Math.floor(Date.UTC(2026, 11, 10, 21, 39, 0) / 1000);
    const dec11Set = Math.floor(Date.UTC(2026, 11, 11, 7, 27, 0) / 1000);
    const dec12Rise = Math.floor(Date.UTC(2026, 11, 11, 21, 42, 0) / 1000);
    const dec12Set = Math.floor(Date.UTC(2026, 11, 12, 7, 29, 0) / 1000);
    const dec13Rise = Math.floor(Date.UTC(2026, 11, 12, 21, 43, 0) / 1000);
    const dec13Set = Math.floor(Date.UTC(2026, 11, 13, 7, 30, 0) / 1000);

    const selected = selectSolarDay(
      nowMs,
      [dec11Rise, dec12Rise, dec13Rise],
      [dec11Set, dec12Set, dec13Set],
      offSec
    );
    expect(selected.sunriseMs).toBe(dec12Rise * 1000);
    expect(selected.sunsetMs).toBe(dec12Set * 1000);
    expect(nowMs < selected.sunriseMs).toBe(true);

    const payload = buildWidgetPayload({
      lang: "ja",
      cityLabel: "東京",
      lat: 35.7,
      lon: 139.7,
      nowMs,
      forecast: {
        utc_offset_seconds: offSec,
        timezone_abbreviation: "GMT+9",
        current: { time: Math.floor(nowMs / 1000), cloud_cover: 20, uv_index: 0, surface_pressure: 1015.0 },
        hourly: { time: [Math.floor(nowMs / 1000)], surface_pressure: [1015.0] },
        daily: { sunrise: [dec11Rise, dec12Rise, dec13Rise], sunset: [dec11Set, dec12Set, dec13Set] },
      },
      air: { current: { time: Math.floor(nowMs / 1000), us_aqi: 30, pm2_5: 7.0 } },
    });

    expect(payload.display.expDayVal).toContain("06:42");
    expect(payload.display.cardColVal).toContain("06:42 (あと1時間12分)");

    // Verify crescent moon sits strictly on LEFT half below horizon (y >= 50, x < 50)
    const decoded = decodeMonochromePng(payload.images.solarArc, 100, 64);
    let leftMoonLit = 0;
    let rightMoonLit = 0;
    for (let y = 50; y < 64; y++) {
      for (let x = 0; x < 100; x++) {
        const a = decoded.rgba[(y * 100 + x) * 4 + 3];
        if (a > 0) {
          if (x < 50) leftMoonLit++;
          else rightMoonLit++;
        }
      }
    }
    expect(leftMoonLit).toBeGreaterThan(15);
    expect(rightMoonLit).toBe(0);
  });

  it("rejects non-GET HTTP methods with 405 Method Not Allowed and Allow header without hitting upstream", async () => {
    const fetchSpy = vi.fn();
    const origFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    try {
      for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
        const res = await workerHandler.fetch(new Request(WORKER_URL, { method }), {});
        expect(res.status, `${method} must return 405`).toBe(405);
        expect(res.headers.get("Allow")).toBe("GET, OPTIONS");
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("validates IANA timezones semantically and falls back cleanly on tz=Bad/Zone with offline=false", async () => {
    expect(sanitizeIanaTimeZone("Asia/Tokyo")).toBe("Asia/Tokyo");
    expect(sanitizeIanaTimeZone("America/New_York")).toBe("America/New_York");
    expect(sanitizeIanaTimeZone("auto")).toBe("auto");
    expect(sanitizeIanaTimeZone("Bad/Zone")).toBeNull();
    expect(sanitizeIanaTimeZone("Mars/Olympus_Mons")).toBeNull();

    const nowSec = Math.floor(Date.now() / 1000);
    const fetchSpy = vi.fn(async (url: string) => {
      expect(String(url)).not.toContain("Bad%2FZone");
      expect(String(url)).toContain("timezone=Asia%2FTokyo");
      if (String(url).includes("air-quality")) {
        return new Response(JSON.stringify({ current: { time: nowSec, us_aqi: 40, pm2_5: 9.2 } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          utc_offset_seconds: 9 * 3600,
          timezone_abbreviation: "GMT+9",
          current: { time: nowSec, cloud_cover: 35, uv_index: 1.5, surface_pressure: 1014.0 },
          hourly: { time: [nowSec - 3600, nowSec], surface_pressure: [1013.8, 1014.0] },
          daily: { sunrise: [nowSec - 7200], sunset: [nowSec + 14400] },
        }),
        { status: 200 }
      );
    });

    const origFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    try {
      const res = await workerHandler.fetch(new Request(`${WORKER_URL}?lang=en&city=tokyo&tz=Bad/Zone`), {});
      expect(res.status).toBe(200);
      const json = (await res.json()) as WidgetResponsePayload;
      expect(json.meta.offline).toBe(false);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("does NOT borrow Tokyo GMT+9 when custom GPS coordinates (New York) fall back offline", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Upstream down")) as unknown as typeof fetch;
    try {
      const res = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=en&city=gps&lat=40.71&lon=-74.01`),
        {}
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Cache")).toBe("FALLBACK");
      const json = (await res.json()) as WidgetResponsePayload;
      expect(json.meta.offline).toBe(true);
      expect(json.meta.tzAbbr).toBe("GMT-5");
      expect(json.meta.tzAbbr).not.toBe("GMT+9");
      expect(json.display.expHdr).toContain("GMT-5");
      // Coordinates quantized to 0.1 deg
      expect(json.meta.lat).toBe(40.7);
      expect(json.meta.lon).toBe(-74);
      decodeMonochromePng(json.images.solarArc, 100, 64);
      decodeMonochromePng(json.images.baroSpark, 100, 44);
      decodeMonochromePng(json.images.ruleV, 20, 100);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("rate-limits origin cache-miss bursts with HTTP 429 and blocks upstream calls while allowing cache HITs", async () => {
    resetOriginRateLimitForTests();
    const fetchSpy = vi.fn().mockRejectedValue(new Error("Offline test stub"));
    const origFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    try {
      // First 15 MISSes from same IP pass through
      for (let i = 0; i < 15; i++) {
        const res = await workerHandler.fetch(
          new Request(`${WORKER_URL}?lang=en&lat=${(10 + i * 0.5).toFixed(1)}&lon=10.0`, {
            headers: { "CF-Connecting-IP": "203.0.113.42" },
          }),
          {}
        );
        expect(res.status).toBe(200);
      }
      const callsAfter15 = fetchSpy.mock.calls.length;
      expect(callsAfter15).toBe(30); // 15 forecast + 15 air

      // 16th MISS from same IP is rate-limited with 429 and ZERO upstream calls
      const blocked = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=en&lat=25.0&lon=10.0`, {
          headers: { "CF-Connecting-IP": "203.0.113.42" },
        }),
        {}
      );
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get("Retry-After")).toBe("60");
      expect(blocked.headers.get("X-Cache")).toBe("RATELIMIT");
      const errJson = (await blocked.json()) as { ok: boolean; error: string; retryAfterSeconds: number };
      expect(errJson).toEqual({ ok: false, error: "rate_limited", retryAfterSeconds: 60 });
      expect(fetchSpy.mock.calls.length).toBe(callsAfter15);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("configures both Cloudflare native [[ratelimits]] bindings in worker/wrangler.toml with distinct namespace_id values", () => {
    const toml = fs.readFileSync(path.join(ROOT, "worker/wrangler.toml"), "utf8");
    const blocks = toml.split("[[ratelimits]]").slice(1);
    expect(blocks.length).toBe(2);

    const parseBlock = (block: string) => ({
      name: /name\s*=\s*"([^"]+)"/.exec(block)?.[1],
      namespaceId: /namespace_id\s*=\s*"([^"]+)"/.exec(block)?.[1],
      limit: Number(/limit\s*=\s*(\d+)/.exec(block)?.[1]),
      period: Number(/period\s*=\s*(\d+)/.exec(block)?.[1]),
    });

    const parsed = blocks.map(parseBlock);
    const ipCfg = parsed.find((b) => b.name === "ORIGIN_MISS_IP_LIMITER");
    const popCfg = parsed.find((b) => b.name === "ORIGIN_MISS_POP_LIMITER");

    expect(ipCfg).toBeDefined();
    expect(popCfg).toBeDefined();
    expect(ipCfg?.limit).toBe(15);
    expect(ipCfg?.period).toBe(60);
    expect(popCfg?.limit).toBe(100);
    expect(popCfg?.period).toBe(60);
    expect(ipCfg?.namespaceId).toBeTruthy();
    expect(popCfg?.namespaceId).toBeTruthy();
    expect(ipCfg?.namespaceId).not.toBe(popCfg?.namespaceId);
  });

  it("enforces ORIGIN_MISS_IP_LIMITER first (skipping POP limiter and upstream fetch) and ORIGIN_MISS_POP_LIMITER second on cache MISS", async () => {
    const fetchSpy = vi.fn();
    const origFetch = globalThis.fetch;
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    try {
      // Case 1: IP limiter rejects -> 429, POP limiter NOT called, upstream fetch NOT called
      const ipReject = vi.fn(async () => ({ success: false }));
      const popNotCalled = vi.fn(async () => ({ success: true }));

      const r1 = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=en&city=tokyo`, {
          headers: { "CF-Connecting-IP": "198.51.100.7" },
        }),
        {
          ORIGIN_MISS_IP_LIMITER: { limit: ipReject },
          ORIGIN_MISS_POP_LIMITER: { limit: popNotCalled },
        }
      );
      expect(r1.status).toBe(429);
      expect(r1.headers.get("Retry-After")).toBe("60");
      expect(r1.headers.get("X-Cache")).toBe("RATELIMIT");
      expect(await r1.json()).toEqual({ ok: false, error: "rate_limited", retryAfterSeconds: 60 });
      expect(ipReject).toHaveBeenCalledWith({ key: "ip:198.51.100.7" });
      expect(popNotCalled).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();

      // Case 2: IP limiter allows, POP limiter rejects -> 429, upstream fetch NOT called
      const ipAllow = vi.fn(async () => ({ success: true }));
      const popReject = vi.fn(async () => ({ success: false }));

      const r2 = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=ja&city=tokyo`, {
          headers: { "CF-Connecting-IP": "198.51.100.8" },
        }),
        {
          ORIGIN_MISS_IP_LIMITER: { limit: ipAllow },
          ORIGIN_MISS_POP_LIMITER: { limit: popReject },
        }
      );
      expect(r2.status).toBe(429);
      expect(r2.headers.get("Retry-After")).toBe("60");
      expect(r2.headers.get("X-Cache")).toBe("RATELIMIT");
      expect(ipAllow).toHaveBeenCalledWith({ key: "ip:198.51.100.8" });
      expect(popReject).toHaveBeenCalledWith({ key: "origin-miss-pop" });
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("bypasses BOTH Cloudflare native [[ratelimits]] bindings on cache HIT and returns 200 + X-Cache: HIT", async () => {
    const origCaches = (globalThis as unknown as { caches?: unknown }).caches;
    const origFetch = globalThis.fetch;
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const cachedBody = JSON.stringify({ meta: { version: "0.6.0", offline: false }, display: {}, images: {} });
    const matchSpy = vi.fn(async () => new Response(cachedBody, {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "X-Cache": "MISS" },
    }));
    (globalThis as unknown as { caches: unknown }).caches = {
      default: { match: matchSpy, put: vi.fn() },
    };

    const ipDeny = vi.fn(async () => ({ success: false }));
    const popDeny = vi.fn(async () => ({ success: false }));

    try {
      const res = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=en&city=tokyo`, {
          headers: { "CF-Connecting-IP": "198.51.100.99" },
        }),
        {
          ORIGIN_MISS_IP_LIMITER: { limit: ipDeny },
          ORIGIN_MISS_POP_LIMITER: { limit: popDeny },
        }
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Cache")).toBe("HIT");
      expect(matchSpy).toHaveBeenCalledTimes(1);
      expect(ipDeny).not.toHaveBeenCalled();
      expect(popDeny).not.toHaveBeenCalled();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = origFetch;
      if (origCaches === undefined) {
        delete (globalThis as unknown as { caches?: unknown }).caches;
      } else {
        (globalThis as unknown as { caches: unknown }).caches = origCaches;
      }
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

  it("v0.6.1: enforces defaultData.config={lang:auto,city:auto}, interval=120, observability in wrangler.toml, and zero Worker URLs in src/", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));
    const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/fixture.json"), "utf8"));
    expect(manifest.defaultData.config).toEqual({ lang: "auto", city: "auto" });
    expect(fixture.config).toEqual({ lang: "auto", city: "auto" });
    expect(manifest.data.interval).toBe(120);
    expect(manifest.interval.seconds).toBe(120);
    expect(manifest.defaultData.response.meta.version).toBe("0.7.2");
    expect(fixture.response.meta.version).toBe("0.7.2");

    const toml = fs.readFileSync(path.join(ROOT, "worker/wrangler.toml"), "utf8");
    expect(toml).toContain("[observability]");
    expect(toml).toContain("[observability.logs]");
    expect(toml).toMatch(/invocation_logs\s*=\s*false/);
    expect(toml).not.toMatch(/invocation_logs\s*=\s*true/);

    // Main app stays 100% zero-backend (zero Worker references in src/)
    for (const file of fs.readdirSync(path.join(ROOT, "src"))) {
      const content = fs.readFileSync(path.join(ROOT, "src", file), "utf8");
      expect(content, `src/${file} must not reference Worker proxy`).not.toContain(
        "daylight-cue-widget-proxy"
      );
    }
  });

  it("v0.6.1: parses RFC 4647 Accept-Language q-values and ISO 3166-1 alpha-2 country mappings accurately", () => {
    expect(normalizeExplicitWidgetLang("auto")).toBeNull();
    expect(normalizeExplicitWidgetLang("default")).toBeNull();
    expect(normalizeExplicitWidgetLang("null")).toBeNull();
    expect(normalizeExplicitWidgetLang("undefined")).toBeNull();
    expect(normalizeExplicitWidgetLang("")).toBeNull();
    expect(normalizeExplicitWidgetLang("ja-JP")).toBe("ja");
    expect(normalizeExplicitWidgetLang("zh-Hant-TW")).toBe("zh");
    expect(normalizeExplicitWidgetLang("es-419")).toBe("es");
    expect(normalizeExplicitWidgetLang("pt-BR")).toBeNull();

    // Strict RFC 9110 qvalue validation, ordering, rejection of invalid/out-of-range weights, length cap
    expect(parseAcceptLanguage("en-US;q=0.7, ja-JP;q=0.9, de-AT;q=0.5")).toBe("ja");
    expect(parseAcceptLanguage("ja-JP;q=0, de-DE;q=0.8, en-US;q=0.5")).toBe("de");
    expect(parseAcceptLanguage("ja-JP;q=0.000, ko-KR;q=0.5")).toBe("ko");
    expect(parseAcceptLanguage("fr-FR;q=1.5, de-DE;q=0.8")).toBe("de");
    expect(parseAcceptLanguage("fr-FR;q=.5, es-ES;q=0.4")).toBe("es");
    expect(parseAcceptLanguage("fr-FR;q=1e2, it-IT;q=0.3")).toBe("it");
    expect(parseAcceptLanguage("fr-FR;q=1.0000, ja-JP;q=0.2")).toBe("ja");
    expect(parseAcceptLanguage("fr-FR;q=-0.5, ko-KR;q=0.2")).toBe("ko");
    expect(parseAcceptLanguage("ja;q=NaN, ko-KR;q=0.4")).toBe("ko");
    expect(parseAcceptLanguage("*;q=1.0, fr-CA;q=0.6")).toBe("fr");
    expect(parseAcceptLanguage("ja;q=abc, ko-KR;q=0.4")).toBe("ko");
    // Ties preserve input order
    expect(parseAcceptLanguage("de-DE;q=0.8, fr-FR;q=0.8")).toBe("de");
    expect(parseAcceptLanguage("pt-BR, ja;q=0.5")).toBe("ja");
    expect(parseAcceptLanguage("zh-Hant-TW, zh-Hans-CN;q=0.9")).toBe("zh");
    expect(parseAcceptLanguage("es-419, es-MX;q=0.8")).toBe("es");
    expect(parseAcceptLanguage("it-CH;q=0.95")).toBe("it");
    expect(parseAcceptLanguage("en-GB;q=0.9, en;q=0.8")).toBe("en");
    expect(parseAcceptLanguage("pt-BR, sv-SE;q=0.8, *;q=0.1")).toBeNull();
    expect(parseAcceptLanguage(null)).toBeNull();
    // Oversized >512B header safety (capped cleanly without throwing; trailing tag past 512B ignored)
    const oversized = `${"xx-XX;q=0.1,".repeat(50)}ja-JP;q=0.9`;
    expect(oversized.length).toBeGreaterThan(512);
    expect(parseAcceptLanguage(oversized)).toBeNull();

    // Country fallback map
    expect(mapCountryToWidgetLang("JP")).toBe("ja");
    expect(mapCountryToWidgetLang("jp")).toBe("ja");
    expect(mapCountryToWidgetLang("KR")).toBe("ko");
    for (const c of ["CN", "TW", "HK", "MO"]) expect(mapCountryToWidgetLang(c)).toBe("zh");
    for (const c of ["DE", "AT", "LI"]) expect(mapCountryToWidgetLang(c)).toBe("de");
    for (const c of ["FR", "MC"]) expect(mapCountryToWidgetLang(c)).toBe("fr");
    for (const c of ["ES", "MX", "AR", "CO", "CL", "PE"]) expect(mapCountryToWidgetLang(c)).toBe("es");
    for (const c of ["IT", "SM", "VA"]) expect(mapCountryToWidgetLang(c)).toBe("it");
    for (const c of ["US", "GB", "AU", "CA", "SG", "CH", "BE"]) expect(mapCountryToWidgetLang(c)).toBeNull();
  });

  it("v0.6.1: enforces strict 5-step language priority and request.cf auto-location", () => {
    const mkReq = (urlStr: string, headers: Record<string, string> = {}, cf?: CfRequestGeo) => {
      const req = new Request(urlStr, { headers });
      if (cf) {
        Object.defineProperty(req, "cf", { value: cf, configurable: true });
      }
      return req;
    };

    // 1. Explicit ?lang=en NEVER overridden by headers or cf.country=JP
    const rExplicit = mkReq(
      `${WORKER_URL}?lang=en&city=tokyo`,
      { "X-EvenHub-Language": "ja", "Accept-Language": "ja-JP,ja;q=0.9" },
      { country: "JP" }
    );
    expect(resolveWidgetLang(rExplicit, new URL(rExplicit.url))).toMatchObject({
      lang: "en",
      langSource: "query",
    });

    // 2. X-EvenHub-Language overrides Accept-Language and cf.country when lang=auto
    const rHeader = mkReq(
      `${WORKER_URL}?lang=auto`,
      { "X-EvenHub-Language": "ko-KR", "Accept-Language": "ja-JP" },
      { country: "JP" }
    );
    expect(resolveWidgetLang(rHeader, new URL(rHeader.url))).toMatchObject({
      lang: "ko",
      langSource: "header",
    });

    // 3. Accept-Language overrides cf.country when lang=auto
    const rAccept = mkReq(
      `${WORKER_URL}?lang=auto`,
      { "Accept-Language": "de-DE,de;q=0.9,en;q=0.5" },
      { country: "JP" }
    );
    expect(resolveWidgetLang(rAccept, new URL(rAccept.url))).toMatchObject({
      lang: "de",
      langSource: "accept-language",
    });

    // 4. cf.country resolves when lang=auto and no headers match
    const rCountry = mkReq(`${WORKER_URL}?lang=auto`, {}, { country: "JP" });
    expect(resolveWidgetLang(rCountry, new URL(rCountry.url))).toMatchObject({
      lang: "ja",
      langSource: "cf-country",
    });

    // 5. Default "en" when nothing matches
    const rDefault = mkReq(`${WORKER_URL}`, {}, { country: "US" });
    expect(resolveWidgetLang(rDefault, new URL(rDefault.url))).toMatchObject({
      lang: "en",
      langSource: "default",
    });

    // Auto-location: Tokyo cf coords snap to localized Tokyo preset
    const rTokyoCf = mkReq(
      `${WORKER_URL}?lang=auto&city=auto`,
      { "Accept-Language": "ja-JP" },
      { country: "JP", latitude: "35.6812", longitude: "139.7671", timezone: "Asia/Tokyo" }
    );
    const pTokyoCf = resolveRequestParams(rTokyoCf, new URL(rTokyoCf.url), Date.now());
    expect(pTokyoCf.cityLabel).toBe("東京");
    expect(pTokyoCf.locationSource).toBe("cf");
    expect(pTokyoCf.autoResolved).toBe(true);

    // Auto-location: Arbitrary non-preset coords (Osaka) quantize to 0.1 deg + localized Local label
    const rOsakaCf = mkReq(
      `${WORKER_URL}?lang=auto&city=auto`,
      {},
      { country: "JP", latitude: 34.6937, longitude: 135.5023, timezone: "Asia/Tokyo" }
    );
    const pOsakaCf = resolveRequestParams(rOsakaCf, new URL(rOsakaCf.url), Date.now());
    expect(pOsakaCf.lat).toBe(34.7);
    expect(pOsakaCf.lon).toBe(135.5);
    expect(pOsakaCf.cityLabel).toBe("現在地");
    expect(pOsakaCf.tzParam).toBe("Asia/Tokyo");
    expect(pOsakaCf.locationSource).toBe("cf");
    expect(pOsakaCf.autoResolved).toBe(true);
  });

  it("v0.6.1: splits caches.default vs client headers and isolates ja-JP vs en-US under /api/widget?lang=auto", async () => {
    const origCaches = (globalThis as unknown as { caches?: unknown }).caches;
    const origFetch = globalThis.fetch;

    const store = new Map<string, { body: string; headers: Headers }>();
    const cacheMock = {
      match: vi.fn(async (req: Request) => {
        const hit = store.get(req.url);
        if (!hit) return undefined;
        return new Response(hit.body, { status: 200, headers: new Headers(hit.headers) });
      }),
      put: vi.fn(async (req: Request, res: Response) => {
        const body = await res.clone().text();
        store.set(req.url, { body, headers: new Headers(res.headers) });
      }),
    };
    (globalThis as unknown as { caches: unknown }).caches = { default: cacheMock };

    const nowSec = Math.floor(Date.now() / 1000);
    globalThis.fetch = vi.fn(async (url: string) => {
      if (String(url).includes("air-quality")) {
        return new Response(JSON.stringify({ current: { time: nowSec, us_aqi: 42, pm2_5: 9.1 } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          utc_offset_seconds: 9 * 3600,
          timezone_abbreviation: "GMT+9",
          current: { time: nowSec, cloud_cover: 35, uv_index: 1.5, surface_pressure: 1014.0 },
          hourly: { time: [nowSec - 3600, nowSec], surface_pressure: [1013.8, 1014.0] },
          daily: { sunrise: [nowSec - 7200], sunset: [nowSec + 14400] },
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    try {
      // 1. Auto JA MISS -> private client headers, public caches.default entry, dynamic X-Lang-Source
      const resJa1 = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=auto&city=tokyo`, {
          headers: { "Accept-Language": "ja-JP,ja;q=0.9" },
        }),
        {}
      );
      expect(resJa1.status).toBe(200);
      expect(resJa1.headers.get("X-Cache")).toBe("MISS");
      expect(resJa1.headers.get("X-Lang-Source")).toBe("accept-language");
      expect(resJa1.headers.get("X-Location-Source")).toBe("query-city");
      expect(resJa1.headers.get("Access-Control-Expose-Headers")).toContain("X-Lang-Source");
      expect(resJa1.headers.get("Cache-Control")).toBe("private, max-age=60");
      expect(resJa1.headers.get("Vary")).toContain("Accept-Language");
      expect(resJa1.headers.get("Vary")).toContain("X-EvenHub-Language");
      expect(resJa1.headers.get("Vary")).toContain("X-EvenHub-Locale");
      expect(resJa1.headers.get("Vary")).toContain("X-App-Language");
      const jJa1 = (await resJa1.json()) as WidgetResponsePayload;
      expect(jJa1.meta.lang).toBe("ja");
      expect("langSource" in jJa1.meta).toBe(false);
      expect("locationSource" in jJa1.meta).toBe(false);

      // 2. Auto EN on SAME URL -> must NOT collide with JA in caches.default
      const resEn1 = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=auto&city=tokyo`, {
          headers: { "Accept-Language": "en-US,en;q=0.9" },
        }),
        {}
      );
      expect(resEn1.status).toBe(200);
      expect(resEn1.headers.get("X-Cache")).toBe("MISS");
      expect(resEn1.headers.get("X-Lang-Source")).toBe("accept-language");
      expect(resEn1.headers.get("Cache-Control")).toBe("private, max-age=60");
      const jEn1 = (await resEn1.json()) as WidgetResponsePayload;
      expect(jEn1.meta.lang).toBe("en");

      // 3. Auto JA second call -> HIT from caches.default, still private + Vary + X-Lang-Source
      const resJa2 = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=auto&city=tokyo`, {
          headers: { "Accept-Language": "ja-JP,ja;q=0.9" },
        }),
        {}
      );
      expect(resJa2.status).toBe(200);
      expect(resJa2.headers.get("X-Cache")).toBe("HIT");
      expect(resJa2.headers.get("X-Lang-Source")).toBe("accept-language");
      expect(resJa2.headers.get("Cache-Control")).toBe("private, max-age=60");
      expect(resJa2.headers.get("Vary")).toContain("Accept-Language");
      const jJa2 = (await resJa2.json()) as WidgetResponsePayload;
      expect(jJa2.meta.lang).toBe("ja");

      // Verify internal caches.default entries were stored with public Cache-Control & Vary: Accept-Encoding
      expect(store.size).toBe(2);
      for (const entry of store.values()) {
        expect(entry.headers.get("Cache-Control")).toBe("public, s-maxage=60, stale-while-revalidate=300");
        expect(entry.headers.get("Vary")).toBe("Accept-Encoding");
      }

      // 4. Cross-source HIT: populate via explicit ?lang=de&city=tokyo, then hit via ?lang=auto&city=tokyo + Accept-Language: de-DE
      const resDeExp = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=de&city=tokyo`, {
          headers: { "Accept-Language": "ja-JP" },
        }),
        {}
      );
      expect(resDeExp.status).toBe(200);
      expect(resDeExp.headers.get("X-Cache")).toBe("MISS");
      expect(resDeExp.headers.get("X-Lang-Source")).toBe("query");
      expect(resDeExp.headers.get("Cache-Control")).toBe("public, s-maxage=60, stale-while-revalidate=300");
      expect(resDeExp.headers.get("Vary")).toBe("Accept-Encoding");

      const resDeAutoHit = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=auto&city=tokyo`, {
          headers: { "Accept-Language": "de-DE,de;q=0.9" },
        }),
        {}
      );
      expect(resDeAutoHit.status).toBe(200);
      expect(resDeAutoHit.headers.get("X-Cache")).toBe("HIT");
      expect(resDeAutoHit.headers.get("X-Lang-Source")).toBe("accept-language");
      expect(resDeAutoHit.headers.get("X-Location-Source")).toBe("query-city");
      expect(resDeAutoHit.headers.get("Cache-Control")).toBe("private, max-age=60");
      expect(resDeAutoHit.headers.get("Vary")).toContain("Accept-Language");
      const jDeHit = (await resDeAutoHit.json()) as WidgetResponsePayload;
      expect(jDeHit.meta.lang).toBe("de");
      expect("langSource" in jDeHit.meta).toBe(false);
      expect("locationSource" in jDeHit.meta).toBe(false);

      // 5. X-App-Language header resolution + Vary coverage
      const resAppLang = await workerHandler.fetch(
        new Request(`${WORKER_URL}?lang=auto&city=tokyo`, {
          headers: { "X-App-Language": "ko" },
        }),
        {}
      );
      expect(resAppLang.status).toBe(200);
      expect(resAppLang.headers.get("X-Lang-Source")).toBe("header");
      expect(resAppLang.headers.get("Cache-Control")).toBe("private, max-age=60");
      expect(resAppLang.headers.get("Vary")).toBe(
        "Accept-Encoding, Accept-Language, X-EvenHub-Language, X-EvenHub-Locale, X-App-Language"
      );
      const jAppLang = (await resAppLang.json()) as WidgetResponsePayload;
      expect(jAppLang.meta.lang).toBe("ko");
    } finally {
      globalThis.fetch = origFetch;
      if (origCaches === undefined) {
        delete (globalThis as unknown as { caches?: unknown }).caches;
      } else {
        (globalThis as unknown as { caches: unknown }).caches = origCaches;
      }
    }
  });

  it("v0.6.1 Pass 2: emits strictly enum/boolean-only non-PII telemetry with zero request-controlled string reflection", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Offline stub")) as unknown as typeof fetch;

    try {
      const req = new Request(`${WORKER_URL}?lang=CANARY_Q&city=CANARY_C`, {
        headers: {
          "Accept-Language": "CANARY_AL",
          "X-EvenHub-Language": "CANARY_EH",
        },
      });
      const res = await workerHandler.fetch(req, {});
      expect(res.status).toBe(200);
      expect(logSpy).toHaveBeenCalledTimes(1);

      const loggedRaw = String(logSpy.mock.calls[0][0]);
      expect(loggedRaw).not.toContain("CANARY_Q");
      expect(loggedRaw).not.toContain("CANARY_C");
      expect(loggedRaw).not.toContain("CANARY_AL");
      expect(loggedRaw).not.toContain("CANARY_EH");

      const parsed = JSON.parse(loggedRaw) as Record<string, unknown>;
      expect(parsed).toEqual({
        event: "widget_request",
        langParamMode: "explicit",
        cityParamMode: "preset",
        hasCoords: false,
        hasAcceptLang: true,
        hasEvenHubLang: true,
        cfCountry: null,
        resolvedLang: "en",
        langSource: "default",
        locationSource: "query-city",
        autoResolved: true,
        cacheStatus: "OFFLINE",
      });
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
