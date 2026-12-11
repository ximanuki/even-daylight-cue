import { formatLocalClock } from "./circadian";
import { formatSignedDelta } from "./pressureAir";
import type {
  BarometricSnapshot,
  Breathe60Phase,
  Breathe60Status,
  CircadianSnapshot,
  DailyCheckInEntry,
  EverydayWeatherSnapshot,
  FocusSessionMode,
  FocusTimerStatus,
  WeatherConditionKind,
} from "./types";

const CJK_SANS_FONT =
  '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "PingFang SC", "Apple SD Gothic Neo", sans-serif';

/** 4-bit 16-level grayscale palette (0..15 -> 0..255 step 17). */
function gray(level: number): string {
  const c = Math.max(0, Math.min(15, Math.round(level))) * 17;
  return `rgb(${c},${c},${c})`;
}

/**
 * Dynamically shrink font size from `startPx` down to `minPx` until `ctx.measureText(text).width <= maxWidth`.
 * Keeps wide CJK duration strings (e.g., "13時間54分", "13小时54分", "13시간54분") crisp without clipping.
 */
export function fitCanvasFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startPx: number,
  minPx: number,
  weight: string = "bold"
): number {
  let size = startPx;
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${CJK_SANS_FONT}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size = Math.max(minPx, Number((size - 1).toFixed(1)));
  }
  ctx.font = `${weight} ${minPx}px ${CJK_SANS_FONT}`;
  return minPx;
}

/** Quantize every pixel of an HTMLCanvasElement to exact 16-level grayscale on #000000 black. */
export function quantizeCanvasTo4Bit(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const q = Math.round((lum * (d[i + 3] / 255)) / 17) * 17;
    d[i] = q;
    d[i + 1] = q;
    d[i + 2] = q;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/** Tint a quantized grayscale canvas into Even G2 emerald green for the Companion HUD Mirror. */
export function tintGrayscaleToG2Green(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i] / 255;
    d[i] = Math.round(3 + lum * 71);
    d[i + 1] = Math.round(9 + lum * 213);
    d[i + 2] = Math.round(5 + lum * 123);
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<number[] | null> {
  if (typeof canvas.toBlob === "function") {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!blob) return null;
    const buf = await blob.arrayBuffer();
    return Array.from(new Uint8Array(buf));
  }
  const dataUrl = canvas.toDataURL("image/png");
  const base64 = dataUrl.split(",")[1] ?? "";
  const bin = atob(base64);
  const out = new Array<number>(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export type OpticalGraphicSpec =
  | {
      kind: "solarArc";
      width: number;
      height: number;
      circadian: CircadianSnapshot | null;
      nowMs: number;
      cloudLabel?: string;
      syncingLabel?: string;
      cafLabel?: string;
      weatherCondition?: WeatherConditionKind;
      topRightLabel?: string;
      centerLabel?: string;
    }
  | {
      kind: "weatherHero";
      width: number;
      height: number;
      eyebrowText: string;
      tempText: string;
      feelsText: string;
      rainText: string;
      umbrellaBadge?: string;
      accentLevel: number;
    }
  | {
      kind: "baroAirCuePanel";
      width: number;
      height: number;
      hpaText: string;
      deltaText: string;
      baroStatusText: string;
      baroAlert: "alert" | "watch" | "calm";
      airLeftText: string;
      airBadgeText: string;
      airAlert: "high" | "elevated" | "calm";
      cueText: string;
    }
  | {
      kind: "heroCountdown";
      width: number;
      height: number;
      topLabel?: string;
      bigText: string;
      subText: string;
      accentLevel: number;
    }
  | {
      kind: "baroSparkline";
      width: number;
      height: number;
      baro: BarometricSnapshot | null;
      delta3Label?: string;
      delta6Label?: string;
      spanLabel?: (min: string, max: string) => string;
      nowLabel?: string;
      syncingLabel?: string;
    }
  | {
      kind: "focusRing";
      width: number;
      height: number;
      progress01: number;
      centerLabel: string;
      subLabel: string;
      status: FocusTimerStatus;
      sessionMode: FocusSessionMode;
      offHead: boolean;
    }
  | {
      kind: "constellation";
      width: number;
      height: number;
      entry: DailyCheckInEntry;
      streak: number;
      streakUnit: string;
    }
  | {
      kind: "verticalConstellationWater";
      width: number;
      height: number;
      entry: DailyCheckInEntry;
      nodeLabels: [string, string, string];
      waterLabel: string;
      waterCups: number;
      waterGoal: number;
      dryBadge?: string;
    }
  | {
      kind: "weatherDaylightCard";
      width: number;
      height: number;
      weather: EverydayWeatherSnapshot | null;
      circadian: CircadianSnapshot | null;
      baro: BarometricSnapshot | null;
      nowMs: number;
      feelsLabel: string;
      syncingLabel: string;
    }
  | {
      kind: "forecast12hChart";
      width: number;
      height: number;
      weather: EverydayWeatherSnapshot | null;
      baro: BarometricSnapshot | null;
      nowLabel: string;
      h6Label: string;
      h12Label: string;
      syncingLabel: string;
    }
  | {
      kind: "miniDial";
      width: number;
      height: number;
      solarProgress01: number;
      focusProgress01: number;
      focusRunning: boolean;
      dropAlert: boolean;
      centerText?: string;
    }
  | {
      kind: "breatheRing";
      width: number;
      height: number;
      phase: Breathe60Phase;
      status: Breathe60Status;
      phase01: number;
      phaseSecondsLeft?: number;
      label: string;
      subLabel: string;
    }
  | {
      kind: "eyeRest";
      width: number;
      height: number;
      progress01: number;
      secondsLeft: number;
      secText?: string;
    };

/** Pure helper: normalize 12h pressure history into [0..1] y-coordinates for sparkline rendering. */
export function normalizeSparklineSeries(values: number[]): {
  normalized: number[];
  min: number;
  max: number;
} {
  if (values.length === 0) return { normalized: [], min: 1000, max: 1020 };
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = Math.max(4.0, max - min);
  const padMin = min - (span - (max - min)) / 2;
  const normalized = values.map((v) => Math.max(0, Math.min(1, (v - padMin) / span)));
  return { normalized, min, max };
}

export function drawOpticalGraphic(
  ctx: CanvasRenderingContext2D,
  spec: OpticalGraphicSpec
): void {
  const { width: w, height: h } = spec;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (spec.kind) {
    case "solarArc":
      drawSolarHorizonArc(
        ctx,
        w,
        h,
        spec.circadian,
        spec.nowMs,
        spec.cloudLabel,
        spec.syncingLabel,
        spec.cafLabel,
        spec.weatherCondition,
        spec.topRightLabel,
        spec.centerLabel
      );
      break;
    case "weatherHero":
      drawWeatherHero(
        ctx,
        w,
        h,
        spec.eyebrowText,
        spec.tempText,
        spec.feelsText,
        spec.rainText,
        spec.umbrellaBadge,
        spec.accentLevel
      );
      break;
    case "baroAirCuePanel":
      drawBaroAirCuePanel(
        ctx,
        w,
        h,
        spec.hpaText,
        spec.deltaText,
        spec.baroStatusText,
        spec.baroAlert,
        spec.airLeftText,
        spec.airBadgeText,
        spec.airAlert,
        spec.cueText
      );
      break;
    case "heroCountdown":
      drawHeroCountdown(ctx, w, h, spec.topLabel, spec.bigText, spec.subText, spec.accentLevel);
      break;
    case "baroSparkline":
      drawBaroSparkline(
        ctx,
        w,
        h,
        spec.baro,
        spec.delta3Label ?? "3h",
        spec.delta6Label ?? "6h",
        spec.spanLabel,
        spec.nowLabel ?? "NOW",
        spec.syncingLabel ?? "12h trend syncing..."
      );
      break;
    case "focusRing":
      drawFocusProgressRing(
        ctx,
        w,
        h,
        spec.progress01,
        spec.centerLabel,
        spec.subLabel,
        spec.status,
        spec.sessionMode,
        spec.offHead
      );
      break;
    case "constellation":
      drawRhythmConstellation(ctx, w, h, spec.entry, spec.streak, spec.streakUnit);
      break;
    case "verticalConstellationWater":
      drawVerticalConstellationWater(
        ctx,
        w,
        h,
        spec.entry,
        spec.nodeLabels,
        spec.waterLabel,
        spec.waterCups,
        spec.waterGoal,
        spec.dryBadge
      );
      break;
    case "weatherDaylightCard":
      drawWeatherDaylightCard(
        ctx,
        w,
        h,
        spec.weather,
        spec.circadian,
        spec.baro,
        spec.nowMs,
        spec.feelsLabel,
        spec.syncingLabel
      );
      break;
    case "forecast12hChart":
      drawForecast12hChart(
        ctx,
        w,
        h,
        spec.weather,
        spec.baro,
        spec.nowLabel,
        spec.h6Label,
        spec.h12Label,
        spec.syncingLabel
      );
      break;
    case "miniDial":
      drawMiniSummaryDial(
        ctx,
        w,
        h,
        spec.solarProgress01,
        spec.focusProgress01,
        spec.focusRunning,
        spec.dropAlert,
        spec.centerText
      );
      break;
    case "breatheRing":
      drawBreatheCharacter(ctx, w, h, spec.phase, spec.status);
      break;
    case "eyeRest":
      drawEyeRestTarget(ctx, w, h, spec.progress01, spec.secondsLeft, spec.secText);
      break;
  }
}

/** Refined Optical Hairline: crisp 1px structural top rule (zero 4-sided box halation). */
function drawTopHairline(
  ctx: CanvasRenderingContext2D,
  w: number,
  level = 3,
  lineWidth = 1
): void {
  ctx.strokeStyle = gray(level);
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(0, 0.5);
  ctx.lineTo(w, 0.5);
  ctx.stroke();
}

function drawSolarHorizonArc(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  circadian: CircadianSnapshot | null,
  nowMs: number,
  cloudLabel?: string,
  syncingLabel?: string,
  cafLabel?: string,
  weatherCondition?: WeatherConditionKind,
  topRightLabel?: string,
  centerLabel?: string
): void {
  drawTopHairline(ctx, w, 3, 1);
  const horizonY = h - 35;
  const leftX = 20;
  const rightX = w - 20;
  const spanX = rightX - leftX;
  const arcH = 62;

  const isDayNow = circadian
    ? nowMs >= circadian.sunriseMs && nowMs <= circadian.sunsetMs
    : true;

  // Top-left: crisp monochrome Weather Icon (never tiny ambiguous dash bars)
  const effectiveCondition: WeatherConditionKind =
    weatherCondition ??
    (circadian
      ? circadian.cloudCategory === "CLEAR"
        ? "CLEAR"
        : circadian.cloudCategory === "PARTLY_CLOUDY"
          ? "PARTLY_CLOUDY"
          : "CLOUDY"
      : "CLEAR");
  if (weatherCondition || circadian) {
    drawWeatherGlyph(ctx, 26, 22, effectiveCondition, isDayNow);
  }

  // Top-right (>=14px bold): Humidity + comfort (or cloud fallback when weather unavailable)
  const rightTag =
    topRightLabel ?? (circadian ? `${cloudLabel ?? "CLD"} ${circadian.cloudCoverPct}%` : "");
  if (rightTag) {
    ctx.fillStyle = gray(11);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    fitCanvasFontSize(ctx, rightTag, w - 62, 14, 14, "bold");
    ctx.fillText(rightTag, w - 8, 21, w - 62);
    ctx.textBaseline = "alphabetic";
  }

  // Horizon dashed baseline
  ctx.strokeStyle = gray(5);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(10, horizonY);
  ctx.lineTo(w - 10, horizonY);
  ctx.stroke();
  ctx.setLineDash([]);

  const pointOnArc = (t: number): { x: number; y: number } => {
    const clamped = Math.max(0, Math.min(1, t));
    const x = leftX + clamped * spanX;
    const y = horizonY - Math.sin(clamped * Math.PI) * arcH;
    return { x, y };
  };

  // Base full daylight arc (dim)
  ctx.strokeStyle = gray(4);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const p = pointOnArc(i / 48);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  if (!circadian) {
    const syncText = syncingLabel ?? "Solar data syncing...";
    ctx.fillStyle = gray(10);
    fitCanvasFontSize(ctx, syncText, w - 24, 14, 14, "bold");
    ctx.textAlign = "center";
    ctx.fillText(syncText, w / 2, horizonY - 26, w - 24);
    return;
  }

  const dayLen = Math.max(1, circadian.sunsetMs - circadian.sunriseMs);
  const tMorningEnd = Math.max(0, Math.min(1, (circadian.morningEndMs - circadian.sunriseMs) / dayLen));
  const tPeakEnd = Math.max(tMorningEnd, Math.min(1, (circadian.deepWorkEndMs - circadian.sunriseMs) / dayLen));
  const tCaf = Math.max(0, Math.min(1, (circadian.caffeineCutoffMs - circadian.sunriseMs) / dayLen));
  const rawSolarT = (nowMs - circadian.sunriseMs) / dayLen;
  const isDay = rawSolarT >= 0 && rawSolarT <= 1;

  // Highlight Deep Work Peak segment on the arc
  ctx.strokeStyle = gray(11);
  ctx.lineWidth = 4;
  ctx.beginPath();
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = tMorningEnd + (tPeakEnd - tMorningEnd) * (i / steps);
    const p = pointOnArc(t);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  // Subtle Caffeine Cutoff radial tick on arc during daytime
  if (isDay) {
    const cafPt = pointOnArc(tCaf);
    ctx.strokeStyle = gray(13);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cafPt.x, cafPt.y - 8);
    ctx.lineTo(cafPt.x, cafPt.y + 8);
    ctx.stroke();
  }

  // Sunrise & Sunset endpoint pips
  for (const endX of [leftX, rightX]) {
    ctx.fillStyle = gray(9);
    ctx.beginPath();
    ctx.arc(endX, horizonY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Current Sun Orb (glowing 3-ring daytime orb) or crisp hollow Moon Orb below horizon at night
  if (isDay) {
    const sun = pointOnArc(rawSolarT);
    ctx.fillStyle = gray(4);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = gray(8);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Positioned cleanly below dashed horizon and above bottom clock labels
    const moonX = rawSolarT < 0 ? 74 : 214;
    const moonY = horizonY + 8;
    ctx.strokeStyle = gray(11);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sunrise / Center Milestone / Sunset clock labels along bottom (all >=14px bold, zero overlap)
  const riseClk = formatLocalClock(circadian.sunriseMs, circadian.utcOffsetSeconds);
  const setClk = formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds);
  const cafClk = formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds);
  const midText = centerLabel ?? cafLabel ?? cafClk;

  ctx.fillStyle = gray(11);
  ctx.font = `bold 14px ${CJK_SANS_FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(riseClk, 6, h - 7, 54);

  ctx.textAlign = "center";
  ctx.fillStyle = gray(10);
  fitCanvasFontSize(ctx, midText, w - 124, 14, 14, "bold");
  ctx.fillText(midText, w / 2, h - 7, w - 124);

  ctx.textAlign = "right";
  ctx.fillStyle = gray(11);
  ctx.font = `bold 14px ${CJK_SANS_FONT}`;
  ctx.fillText(setClk, w - 6, h - 7, 54);
}

/**
 * Page 1/4 Right Upper Optical Band (278x84):
 * Borderless Refined Optical Hairline (top 1px rule + 3px left accent bar, ZERO box).
 * Eyebrow (condition + Hi/Lo) + Giant Bold Hero Temp & Feels-like + Rain / Inverted Umbrella Pill.
 */
function drawWeatherHero(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  eyebrowText: string,
  tempText: string,
  feelsText: string,
  rainText: string,
  umbrellaBadge: string | undefined,
  accentLevel: number
): void {
  drawTopHairline(ctx, w, 4, 1);
  ctx.fillStyle = gray(Math.max(8, Math.min(15, accentLevel)));
  ctx.fillRect(0, 2, 3, h - 4);

  const textX = 12;
  const maxW = w - 18;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // Row 1: Eyebrow — Weather condition + High/Low (>=14px bold)
  ctx.fillStyle = gray(11);
  fitCanvasFontSize(ctx, eyebrowText, maxW, 14, 14, "bold");
  ctx.fillText(eyebrowText, textX, 14, maxW);

  // Row 2: GIANT BOLD HERO TEMP (32-34px bold) + Feels-like (16-17px bold) beside it
  ctx.fillStyle = gray(15);
  fitCanvasFontSize(ctx, tempText, 134, 34, 26, "bold");
  const tempW = Math.min(134, Math.ceil(ctx.measureText(tempText).width));
  ctx.fillText(tempText, textX, 43, 134);

  if (feelsText) {
    const feelsX = textX + tempW + 12;
    const feelsMaxW = Math.max(60, w - feelsX - 6);
    ctx.fillStyle = gray(10);
    fitCanvasFontSize(ctx, feelsText, feelsMaxW, 17, 14, "bold");
    ctx.fillText(feelsText, feelsX, 47, feelsMaxW);
  }

  // Row 3: Precipitation & umbrella cue (>=14px bold; inverted filled pill when umbrella needed)
  if (umbrellaBadge) {
    ctx.font = `bold 14px ${CJK_SANS_FONT}`;
    const pillW = Math.min(118, Math.max(62, Math.ceil(ctx.measureText(umbrellaBadge).width) + 16));
    const px = w - pillW - 6;
    const py = 59;
    const ph = 22;

    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, ph, 4);
    ctx.fill();

    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.fillText(umbrellaBadge, px + pillW / 2, py + ph / 2 + 0.5, pillW - 10);

    const rainMaxW = Math.max(60, px - textX - 8);
    ctx.fillStyle = gray(14);
    ctx.textAlign = "left";
    fitCanvasFontSize(ctx, rainText, rainMaxW, 14, 14, "bold");
    ctx.fillText(rainText, textX, 70, rainMaxW);
  } else {
    ctx.fillStyle = gray(11);
    ctx.textAlign = "left";
    fitCanvasFontSize(ctx, rainText, maxW, 14, 14, "bold");
    ctx.fillText(rainText, textX, 70, maxW);
  }
  ctx.textBaseline = "alphabetic";
}

/**
 * Page 1/4 Right Lower Optical Band (278x104):
 * Borderless Refined Optical Hairline (top 1px rule + 3px left accent bar + internal 1px hairline).
 * Row 1: Pressure + 3h delta + Inverted Alert Pill / Calm Status.
 * Row 2: Safe-side Air Quality (zero AQI/PM2.5) + Inverted Mask Pill / Fresh Status.
 * Row 3: Strictly non-duplicate 1-line everyday cue (>=14px bold).
 */
function drawBaroAirCuePanel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hpaText: string,
  deltaText: string,
  baroStatusText: string,
  baroAlert: "alert" | "watch" | "calm",
  airLeftText: string,
  airBadgeText: string,
  airAlert: "high" | "elevated" | "calm",
  cueText: string
): void {
  const isBaroAlert = baroAlert === "alert";
  const isBaroWatch = baroAlert === "watch";
  const isAirHigh = airAlert === "high";
  const isAirElevated = airAlert === "elevated";

  drawTopHairline(ctx, w, isBaroAlert ? 8 : 4, isBaroAlert ? 1.5 : 1);
  const barLevel =
    isBaroAlert || isAirHigh ? 15 : isBaroWatch || isAirElevated ? 12 : 9;
  ctx.fillStyle = gray(barLevel);
  ctx.fillRect(0, 2, 3, h - 4);

  const textX = 12;
  ctx.textBaseline = "middle";

  // Row 1: Barometric pressure + 3h delta + Right Badge/Status
  ctx.font = `bold 14px ${CJK_SANS_FONT}`;
  let baroRightEdge = w - 6;
  if (isBaroAlert || isBaroWatch) {
    const pillW = Math.min(102, Math.max(58, Math.ceil(ctx.measureText(baroStatusText).width) + 14));
    const bx = w - pillW - 6;
    const by = 8;
    const bh = 24;
    ctx.fillStyle = gray(isBaroAlert ? 15 : 12);
    ctx.beginPath();
    ctx.roundRect(bx, by, pillW, bh, 4);
    ctx.fill();
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.fillText(baroStatusText, bx + pillW / 2, by + bh / 2 + 0.5, pillW - 8);
    baroRightEdge = bx - 6;
  } else {
    const lblW = Math.min(84, Math.ceil(ctx.measureText(baroStatusText).width));
    ctx.fillStyle = gray(11);
    ctx.textAlign = "right";
    ctx.fillText(baroStatusText, w - 8, 20, 84);
    baroRightEdge = w - 8 - lblW - 8;
  }

  ctx.textAlign = "left";
  ctx.fillStyle = gray(15);
  ctx.font = `bold 16px ${CJK_SANS_FONT}`;
  const hpaMaxW = Math.min(92, Math.max(66, baroRightEdge - textX));
  const hpaW = Math.min(hpaMaxW, Math.ceil(ctx.measureText(hpaText).width));
  ctx.fillText(hpaText, textX, 20, hpaMaxW);

  if (deltaText) {
    const deltaX = textX + hpaW + 7;
    const deltaMaxW = Math.max(36, baroRightEdge - deltaX);
    ctx.fillStyle = isBaroAlert ? gray(15) : gray(11);
    ctx.font = `bold 14px ${CJK_SANS_FONT}`;
    ctx.fillText(deltaText, deltaX, 20, deltaMaxW);
  }

  // Crisp 1px internal horizontal hairline divider
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(textX, 39.5);
  ctx.lineTo(w - 6, 39.5);
  ctx.stroke();

  // Row 2: Safe-Side Air Quality (zero AQI/PM2.5) + Right Inverted Mask Pill / Fresh Status
  ctx.font = `bold 14px ${CJK_SANS_FONT}`;
  let airRightEdge = w - 6;
  if (isAirHigh || isAirElevated) {
    const pillW = Math.min(116, Math.max(62, Math.ceil(ctx.measureText(airBadgeText).width) + 14));
    const ax = w - pillW - 6;
    const ay = 46;
    const ah = 24;
    ctx.fillStyle = gray(isAirHigh ? 15 : 12);
    ctx.beginPath();
    ctx.roundRect(ax, ay, pillW, ah, 4);
    ctx.fill();
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.fillText(airBadgeText, ax + pillW / 2, ay + ah / 2 + 0.5, pillW - 8);
    airRightEdge = ax - 8;
  } else {
    const lblW = Math.min(84, Math.ceil(ctx.measureText(airBadgeText).width));
    ctx.fillStyle = gray(11);
    ctx.textAlign = "right";
    ctx.fillText(airBadgeText, w - 8, 58, 84);
    airRightEdge = w - 8 - lblW - 8;
  }

  const airLeftMaxW = Math.max(80, airRightEdge - textX);
  ctx.textAlign = "left";
  ctx.fillStyle = gray(14);
  fitCanvasFontSize(ctx, airLeftText, airLeftMaxW, 15, 14, "bold");
  ctx.fillText(airLeftText, textX, 58, airLeftMaxW);

  // Row 3: Strictly non-duplicate 1-line everyday cue (>=14px bold)
  ctx.fillStyle = gray(10);
  ctx.textAlign = "left";
  fitCanvasFontSize(ctx, cueText, w - 18, 14, 14, "bold");
  ctx.fillText(cueText, textX, 87, w - 18);
  ctx.textBaseline = "alphabetic";
}

function drawHeroCountdown(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topLabel: string | undefined,
  bigText: string,
  subText: string,
  accentLevel: number
): void {
  // Asymmetric L-frame: crisp top 1px hairline + left 3px luminous optical bar (zero 4-sided box)
  drawTopHairline(ctx, w, 4, 1);
  ctx.fillStyle = gray(Math.max(8, Math.min(15, accentLevel)));
  ctx.fillRect(0, 2, 3, h - 4);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const textX = 12;
  const maxW = w - 16;
  if (topLabel) {
    ctx.fillStyle = gray(10);
    fitCanvasFontSize(ctx, topLabel, maxW, 12, 10, "bold");
    ctx.fillText(topLabel, textX, 17, maxW);

    ctx.fillStyle = gray(15);
    fitCanvasFontSize(ctx, bigText, maxW, 28, 18, "bold");
    ctx.fillText(bigText, textX, h * 0.52, maxW);

    ctx.fillStyle = gray(9);
    fitCanvasFontSize(ctx, subText, maxW, 11.5, 9.5, "600");
    ctx.fillText(subText, textX, h - 13, maxW);
  } else {
    ctx.fillStyle = gray(15);
    fitCanvasFontSize(ctx, bigText, maxW, 30, 18, "bold");
    ctx.fillText(bigText, textX, h * 0.42, maxW);

    ctx.fillStyle = gray(9);
    fitCanvasFontSize(ctx, subText, maxW, 12.5, 9.5, "600");
    ctx.fillText(subText, textX, h * 0.78, maxW);
  }
  ctx.textBaseline = "alphabetic";
}

function drawBaroSparkline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baro: BarometricSnapshot | null,
  delta3Label = "3h",
  delta6Label = "6h",
  spanLabel?: (min: string, max: string) => string,
  nowLabel = "NOW",
  syncingLabel = "12h trend syncing..."
): void {
  const isDropAlert = baro?.status === "DROP_ALERT";
  drawTopHairline(ctx, w, isDropAlert ? 8 : 3, isDropAlert ? 1.5 : 1);
  if (isDropAlert) {
    ctx.fillStyle = gray(14);
    ctx.fillRect(0, 2, 3, h - 4);
  }

  const curStr = baro?.currentHpa != null ? `${baro.currentHpa.toFixed(1)} hPa` : "-- hPa";
  const d3Str = `${delta3Label} ${formatSignedDelta(baro?.delta3h ?? null)}`;
  const d6Str = `${delta6Label} ${formatSignedDelta(baro?.delta6h ?? null)}`;
  const deltaPair = `${d3Str} | ${d6Str}`;

  ctx.fillStyle = gray(15);
  fitCanvasFontSize(ctx, curStr, 108, 18.5, 14, "bold");
  ctx.textAlign = "left";
  ctx.fillText(curStr, 10, 25, 108);

  ctx.fillStyle = baro?.status === "DROP_ALERT" ? gray(14) : gray(9);
  fitCanvasFontSize(ctx, deltaPair, w - 130, 11.5, 9, "bold");
  ctx.textAlign = "right";
  ctx.fillText(deltaPair, w - 10, 24, w - 130);

  const plotX = 14;
  const plotY = 40;
  const plotW = w - 28;
  const plotH = h - 62;

  ctx.strokeStyle = gray(2);
  ctx.lineWidth = 1;
  for (let row = 0; row <= 2; row++) {
    const gy = plotY + (plotH * row) / 2;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  const series = baro?.pressureHistory12h ?? [];
  if (series.length < 2) {
    ctx.fillStyle = gray(7);
    ctx.font = `12px ${CJK_SANS_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(syncingLabel, w / 2, plotY + plotH / 2, w - 24);
    return;
  }

  const { normalized, min, max } = normalizeSparklineSeries(series);
  const pts = normalized.map((n, idx) => ({
    x: plotX + (plotW * idx) / Math.max(1, normalized.length - 1),
    y: plotY + plotH - n * plotH,
  }));

  ctx.fillStyle =
    baro?.status === "DROP_ALERT" ? gray(5) : baro?.status === "WATCH" ? gray(4) : gray(2);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, plotY + plotH);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts[pts.length - 1].x, plotY + plotH);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = gray(14);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  const last = pts[pts.length - 1];
  ctx.fillStyle = gray(6);
  ctx.beginPath();
  ctx.arc(last.x, last.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = gray(15);
  ctx.beginPath();
  ctx.arc(last.x, last.y, 3.5, 0, Math.PI * 2);
  ctx.fill();

  const spanText = spanLabel
    ? spanLabel(min.toFixed(0), max.toFixed(0))
    : `-12h (${min.toFixed(0)}-${max.toFixed(0)})`;
  ctx.fillStyle = gray(7);
  ctx.font = `600 10.5px ${CJK_SANS_FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(spanText, 12, h - 8, w - 72);
  ctx.textAlign = "right";
  ctx.fillText(nowLabel, w - 12, h - 8, 56);
}

function drawFocusProgressRing(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress01: number,
  centerLabel: string,
  subLabel: string,
  status: FocusTimerStatus,
  sessionMode: FocusSessionMode,
  offHead: boolean
): void {
  const isBreak = sessionMode === "break";
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.36;

  // Distinct outer dashed halo during Auto-Break mode
  if (isBreak) {
    ctx.strokeStyle = gray(8);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // 12 subtle clock dial ticks during Focus mode
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 - Math.PI / 2;
      ctx.strokeStyle = gray(i % 3 === 0 ? 7 : 4);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
      ctx.lineTo(cx + Math.cos(a) * (r + 10), cy + Math.sin(a) * (r + 10));
      ctx.stroke();
    }
  }

  // Base ring track
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = isBreak ? 7 : 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const p = Math.max(0, Math.min(1, progress01));
  if (p > 0.005) {
    const start = -Math.PI / 2;
    const end = start + Math.PI * 2 * p;
    ctx.strokeStyle = isBreak
      ? gray(status === "running" ? 13 : 9)
      : status === "running"
        ? gray(15)
        : status === "paused"
          ? gray(9)
          : gray(13);
    ctx.lineWidth = isBreak ? 7 : 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.stroke();

    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(end) * r, cy + Math.sin(end) * r, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = gray(15);
  ctx.font = `bold 23px ${CJK_SANS_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(centerLabel, cx, cy - 10, r * 1.65);

  ctx.fillStyle = isBreak ? gray(13) : offHead ? gray(12) : gray(10);
  fitCanvasFontSize(ctx, subLabel, r * 1.75, 14, 14, "bold");
  ctx.fillText(subLabel, cx, cy + 16, r * 1.75);
  ctx.textBaseline = "alphabetic";
}

function drawRhythmConstellation(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  entry: DailyCheckInEntry,
  streak: number,
  streakUnit: string
): void {
  drawTopHairline(ctx, w, 3, 1);
  const cy = h / 2;
  const xs = [44, 114, 184];
  const flags = [entry.morningDaylight, entry.caffeineCutoff, entry.focusBlock];

  for (let i = 0; i < 2; i++) {
    const bothDone = flags[i] && flags[i + 1];
    ctx.strokeStyle = bothDone ? gray(13) : gray(4);
    ctx.lineWidth = bothDone ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(xs[i] + 12, cy);
    ctx.lineTo(xs[i + 1] - 12, cy);
    ctx.stroke();
  }

  flags.forEach((done, idx) => {
    const x = xs[idx];
    if (done) {
      ctx.fillStyle = gray(5);
      ctx.beginPath();
      ctx.arc(x, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gray(15);
      ctx.beginPath();
      ctx.arc(x, cy, 7.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = gray(7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, cy, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  ctx.fillStyle = gray(15);
  ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(`${streak}${streakUnit}`, w - 14, cy);
  ctx.textBaseline = "alphabetic";
}

/**
 * Page 3 Left Optical Tile (156x144): Vertical 3-node Rhythm Constellation + Water Progress Bar.
 */
function drawVerticalConstellationWater(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  entry: DailyCheckInEntry,
  nodeLabels: [string, string, string],
  waterLabel: string,
  waterCups: number,
  waterGoal: number,
  dryBadge?: string
): void {
  drawTopHairline(ctx, w, 3, 1);
  const cx = 25;
  const ys = [22, 51, 80];
  const flags = [entry.morningDaylight, entry.caffeineCutoff, entry.focusBlock];

  // Vertical connecting constellation lines
  for (let i = 0; i < 2; i++) {
    const bothDone = flags[i] && flags[i + 1];
    ctx.strokeStyle = bothDone ? gray(13) : gray(4);
    ctx.lineWidth = bothDone ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, ys[i] + 9);
    ctx.lineTo(cx, ys[i + 1] - 9);
    ctx.stroke();
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  flags.forEach((done, idx) => {
    const y = ys[idx];
    if (done) {
      ctx.fillStyle = gray(5);
      ctx.beginPath();
      ctx.arc(cx, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gray(15);
      ctx.beginPath();
      ctx.arc(cx, y, 5.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = gray(7);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, y, 5.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = done ? gray(14) : gray(9);
    ctx.font = `bold 14px ${CJK_SANS_FONT}`;
    ctx.fillText(nodeLabels[idx], 42, y, w - 48);
  });

  // Divider above hydration progress bar
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(8, 98);
  ctx.lineTo(w - 8, 98);
  ctx.stroke();

  // Water progress label & count (with optional Dry +1 cue)
  const safeGoal = Math.max(1, waterGoal);
  const ratio = Math.max(0, Math.min(1, waterCups / safeGoal));
  ctx.fillStyle = gray(12);
  ctx.font = `bold 14px ${CJK_SANS_FONT}`;
  ctx.textAlign = "left";
  const leftText = dryBadge ? `${waterLabel} ${dryBadge}` : waterLabel;
  fitCanvasFontSize(ctx, leftText, w - 58, 14, 14, "bold");
  ctx.fillText(leftText, 8, 114, w - 58);

  ctx.fillStyle = waterCups >= safeGoal ? gray(15) : gray(12);
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`${waterCups}/${safeGoal}`, w - 8, 114);

  // Horizontal progress bar track + fill
  const barX = 8;
  const barY = 127;
  const barW = w - 16;
  const barH = 10;
  ctx.fillStyle = gray(3);
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 4);
  ctx.fill();

  const fillW = Math.round(barW * ratio);
  if (fillW > 0) {
    ctx.fillStyle = waterCups >= safeGoal ? gray(15) : gray(12);
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(6, fillW), barH, 4);
    ctx.fill();
  }
  ctx.textBaseline = "alphabetic";
}

function drawWeatherGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  condition: WeatherConditionKind,
  isDay: boolean
): void {
  const drawCloud = (x: number, y: number, lum: number) => {
    ctx.fillStyle = gray(lum);
    ctx.beginPath();
    ctx.arc(x - 10, y + 3, 7, 0, Math.PI * 2);
    ctx.arc(x - 1, y - 2, 9.5, 0, Math.PI * 2);
    ctx.arc(x + 9, y + 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 10, y + 2, 20, 8);
  };

  if (condition === "CLEAR") {
    if (isDay) {
      ctx.fillStyle = gray(15);
      ctx.beginPath();
      ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = gray(13);
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 11.5, cy + Math.sin(a) * 11.5);
        ctx.lineTo(cx + Math.cos(a) * 15.5, cy + Math.sin(a) * 15.5);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = gray(15);
      ctx.beginPath();
      ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(cx + 5, cy - 3, 8.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (condition === "PARTLY_CLOUDY") {
    if (isDay) {
      ctx.fillStyle = gray(15);
      ctx.beginPath();
      ctx.arc(cx - 8, cy - 7, 6.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = gray(14);
      ctx.beginPath();
      ctx.arc(cx - 8, cy - 7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(cx - 4.8, cy - 9, 5.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp dark cutout halo so sun/moon separates cleanly from foreground cloud on 16-gray G2
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(cx - 7, cy + 7, 8.6, 0, Math.PI * 2);
    ctx.arc(cx + 2, cy + 2, 11.2, 0, Math.PI * 2);
    ctx.arc(cx + 12, cy + 6, 9.1, 0, Math.PI * 2);
    ctx.fill();
    drawCloud(cx + 3, cy + 4, 12);
  } else if (condition === "FOG") {
    ctx.strokeStyle = gray(12);
    ctx.lineWidth = 2.6;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 15 + (i === 0 ? 4 : 0), cy + i * 7);
      ctx.lineTo(cx + 15 - (i === 1 ? 5 : 0), cy + i * 7);
      ctx.stroke();
    }
  } else if (condition === "RAIN" || condition === "DRIZZLE") {
    drawCloud(cx, cy - 4, 11);
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2.2;
    const xs = condition === "RAIN" ? [-8, 0, 8] : [-5, 5];
    for (const dx of xs) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 9);
      ctx.lineTo(cx + dx - 3, cy + 17);
      ctx.stroke();
    }
  } else if (condition === "SNOW") {
    drawCloud(cx, cy - 4, 11);
    ctx.fillStyle = gray(15);
    for (const [dx, dy] of [
      [-8, 12],
      [0, 16],
      [8, 12],
    ]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (condition === "STORM") {
    drawCloud(cx, cy - 5, 11);
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy + 5);
    ctx.lineTo(cx - 4, cy + 13);
    ctx.lineTo(cx + 2, cy + 13);
    ctx.lineTo(cx - 3, cy + 21);
    ctx.stroke();
  } else {
    drawCloud(cx, cy + 1, 12);
  }
}

/**
 * Page 1/4 Overview Left Tile (164x144):
 * Weather silhouette + 18px bold temp + 14px bold feels-like + daylight arc + 12h pressure sparkline.
 */
function drawWeatherDaylightCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: EverydayWeatherSnapshot | null,
  circadian: CircadianSnapshot | null,
  baro: BarometricSnapshot | null,
  nowMs: number,
  feelsLabel: string,
  syncingLabel: string
): void {
  drawTopHairline(ctx, w, 3, 1);

  if (!weather && !circadian) {
    ctx.fillStyle = gray(10);
    fitCanvasFontSize(ctx, syncingLabel, w - 16, 14, 14, "bold");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(syncingLabel, w / 2, h / 2, w - 16);
    ctx.textBaseline = "alphabetic";
    return;
  }

  const isDay = circadian ? !circadian.isPreSunrise && !circadian.isPostSunsetWindDown : true;
  const condition: WeatherConditionKind = weather?.condition ?? "CLOUDY";

  // Top-left weather glyph
  drawWeatherGlyph(ctx, 29, 30, condition, isDay);

  // Top-right bold temperature (>=18px) & feels-like (>=14px bold)
  const tempText = weather?.tempC != null ? `${weather.tempC}°C` : "--°C";
  ctx.fillStyle = gray(15);
  fitCanvasFontSize(ctx, tempText, w - 64, 24, 18, "bold");
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(tempText, w - 8, 22, w - 64);

  ctx.fillStyle = gray(11);
  fitCanvasFontSize(ctx, feelsLabel, w - 64, 14, 14, "bold");
  ctx.fillText(feelsLabel, w - 8, 45, w - 64);
  ctx.textBaseline = "alphabetic";

  // Middle band: daylight horizon arc (y = 62..96)
  const horizonY = 93;
  const leftX = 12;
  const rightX = w - 12;
  const spanX = rightX - leftX;
  const arcH = 27;
  const arcPt = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return { x: leftX + c * spanX, y: horizonY - Math.sin(c * Math.PI) * arcH };
  };

  ctx.strokeStyle = gray(4);
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(8, horizonY);
  ctx.lineTo(w - 8, horizonY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = gray(5);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const p = arcPt(i / 28);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();

  if (circadian) {
    const dayLen = Math.max(1, circadian.sunsetMs - circadian.sunriseMs);
    const rawT = (nowMs - circadian.sunriseMs) / dayLen;
    if (rawT >= 0 && rawT <= 1) {
      const sun = arcPt(rawT);
      ctx.fillStyle = gray(7);
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gray(15);
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const mx = rawT < 0 ? 32 : w - 32;
      ctx.strokeStyle = gray(12);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mx, horizonY + 5, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Lower band: 12h pressure mini-sparkline (y = 108..136)
  const spTop = 109;
  const spBot = 136;
  const spX = 12;
  const spW = w - 24;
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(spX, (spTop + spBot) / 2);
  ctx.lineTo(spX + spW, (spTop + spBot) / 2);
  ctx.stroke();

  const series = baro?.pressureHistory12h ?? [];
  const vals = series.length >= 2 ? series : [1013.2, 1013.0, 1012.9, 1013.0];
  const { normalized } = normalizeSparklineSeries(vals);
  ctx.strokeStyle = baro?.status === "DROP_ALERT" || baro?.status === "WATCH" ? gray(15) : gray(12);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  normalized.forEach((n, idx) => {
    const px = spX + (spW * idx) / Math.max(1, normalized.length - 1);
    const py = spBot - n * (spBot - spTop);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const lastIdx = normalized.length - 1;
  if (lastIdx >= 0) {
    const lx = spX + spW;
    const ly = spBot - normalized[lastIdx] * (spBot - spTop);
    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Page 1/4 12h Detail Top-Left Canvas (288x144):
 * 12-Hour Temperature + Precipitation Probability Bars + Pressure Curve (all labels >=14px bold).
 */
function drawForecast12hChart(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weather: EverydayWeatherSnapshot | null,
  baro: BarometricSnapshot | null,
  nowLabel: string,
  h6Label: string,
  h12Label: string,
  syncingLabel: string
): void {
  const isDrop = baro?.status === "DROP_ALERT";
  drawTopHairline(ctx, w, isDrop ? 8 : 3, isDrop ? 1.5 : 1);
  if (isDrop) {
    ctx.fillStyle = gray(14);
    ctx.fillRect(0, 2, 3, h - 4);
  }

  const pts = weather?.hourly12h ?? [];
  const temps = pts.map((p) => p.tempC).filter((v): v is number => v !== null);
  const precips = pts.map((p) => p.precipProbPct ?? 0);

  if (temps.length < 2) {
    ctx.fillStyle = gray(9);
    ctx.font = `bold 14px ${CJK_SANS_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(syncingLabel, w / 2, h / 2, w - 20);
    ctx.textBaseline = "alphabetic";
    return;
  }

  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const maxRain = precips.length > 0 ? Math.max(...precips) : 0;

  // Header row (>=14px bold)
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = gray(15);
  ctx.font = `bold 16px ${CJK_SANS_FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(`${minT}°..${maxT}°C`, 10, 22, 130);

  ctx.fillStyle = maxRain >= 40 ? gray(15) : gray(10);
  ctx.font = `bold 14px ${CJK_SANS_FONT}`;
  ctx.textAlign = "right";
  const rainTopText = `${maxRain}%`;
  ctx.fillText(rainTopText, w - 10, 22, 120);

  const plotX = 14;
  const plotY = 34;
  const plotW = w - 28;
  const plotH = 82;

  // Grid lines
  ctx.strokeStyle = gray(2);
  ctx.lineWidth = 1;
  for (let row = 0; row <= 2; row++) {
    const gy = plotY + (plotH * row) / 2;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  // Precipitation probability vertical bars along bottom half of plot
  const count = pts.length;
  const barW = Math.max(6, Math.floor(plotW / Math.max(1, count) - 4));
  pts.forEach((p, idx) => {
    const rain = Math.max(0, Math.min(100, p.precipProbPct ?? 0));
    if (rain <= 0) return;
    const bh = Math.max(3, Math.round((rain / 100) * (plotH * 0.55)));
    const bx = plotX + (plotW * idx) / Math.max(1, count - 1) - barW / 2;
    ctx.fillStyle = rain >= 40 ? gray(9) : gray(4);
    ctx.fillRect(Math.max(plotX, bx), plotY + plotH - bh, barW, bh);
  });

  // Subtle dashed pressure overlay
  const pressPts = pts
    .map((p, idx) => ({ idx, val: p.pressureHpa }))
    .filter((p): p is { idx: number; val: number } => p.val !== null);
  if (pressPts.length >= 2) {
    const { normalized } = normalizeSparklineSeries(pressPts.map((p) => p.val));
    ctx.strokeStyle = gray(7);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    pressPts.forEach((p, i) => {
      const px = plotX + (plotW * p.idx) / Math.max(1, count - 1);
      const py = plotY + plotH - normalized[i] * plotH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Temperature polyline (bright luminous line + milestone dots)
  const tSpan = Math.max(4, maxT - minT);
  const tPadMin = minT - (tSpan - (maxT - minT)) / 2;
  ctx.strokeStyle = gray(15);
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  let started = false;
  pts.forEach((p, idx) => {
    if (p.tempC === null) return;
    const px = plotX + (plotW * idx) / Math.max(1, count - 1);
    const py = plotY + plotH - ((p.tempC - tPadMin) / tSpan) * (plotH - 12) - 6;
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  });
  ctx.stroke();

  // Dots at key 3-hour markers
  pts.forEach((p, idx) => {
    if (p.tempC === null || idx % 3 !== 0) return;
    const px = plotX + (plotW * idx) / Math.max(1, count - 1);
    const py = plotY + plotH - ((p.tempC - tPadMin) / tSpan) * (plotH - 12) - 6;
    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Bottom x-axis labels (>= 14px bold)
  ctx.fillStyle = gray(10);
  ctx.font = `bold 14px ${CJK_SANS_FONT}`;
  ctx.textAlign = "left";
  ctx.fillText(nowLabel, plotX, h - 7, 80);
  ctx.textAlign = "center";
  ctx.fillText(h6Label, plotX + plotW / 2, h - 7, 80);
  ctx.textAlign = "right";
  ctx.fillText(h12Label, plotX + plotW, h - 7, 80);
}

function drawMiniSummaryDial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  solarProgress01: number,
  focusProgress01: number,
  focusRunning: boolean,
  dropAlert: boolean,
  centerText?: string
): void {
  const cx = w / 2;
  const cy = h / 2;

  if (dropAlert) {
    ctx.strokeStyle = gray(10);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, 64, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = gray(4);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, Math.PI, Math.PI * 2);
  ctx.stroke();

  const sunAng = Math.PI + Math.PI * Math.max(0, Math.min(1, solarProgress01));
  ctx.fillStyle = gray(15);
  ctx.beginPath();
  ctx.arc(cx + Math.cos(sunAng) * 52, cy + Math.sin(sunAng) * 52, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 35, 0, Math.PI * 2);
  ctx.stroke();

  if (focusProgress01 > 0.01) {
    ctx.strokeStyle = focusRunning ? gray(15) : gray(10);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * focusProgress01);
    ctx.stroke();
  }

  const label = centerText ?? (dropAlert ? "DROP" : focusRunning ? "RUN" : "CUE");
  ctx.fillStyle = gray(14);
  fitCanvasFontSize(ctx, label, 58, 14, 14, "bold");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy, 58);
  ctx.textBaseline = "alphabetic";
}

/**
 * Approved Option A ("Chubby Round Chibi Side Profile" / まん丸デフォルメ横顔キャラ)
 * drawn natively at 160x144 in 4-bit 16-level grayscale for Even G2 & Companion HUD mirror.
 * v0.4.0 (Q2 Option A): Pure phase character art with ZERO per-second numerals/text inside
 * the PNG so BLE updateImageRawData only fires on phase transitions (3 PNGs per 14s cycle).
 */
function drawBreatheCharacter(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  phase: Breathe60Phase,
  status: Breathe60Status
): void {
  if (status === "running") {
    ctx.strokeStyle = gray(4);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(20, 1);
    ctx.lineTo(w - 20, 1);
    ctx.stroke();
  }

  const isPaused = status === "paused";
  const isCompleted = status === "completed";
  const effectiveMode: "inhale" | "hold" | "exhale" | "paused" | "completed" = isCompleted
    ? "completed"
    : isPaused
      ? "paused"
      : status === "inactive"
        ? "inhale"
        : phase;

  ctx.save();
  if (w !== 160 || h !== 144) {
    ctx.scale(w / 160, h / 144);
  }
  // Center the pure character composition cleanly across the full 160x144 height (no bottom text bar)
  ctx.translate(80, 74);
  ctx.scale(1.08, 1.08);
  ctx.translate(-80, -66);

  // 1. Petite rounded 2-head-tall body (low luminance fill so facial features pop on G2)
  ctx.beginPath();
  ctx.moveTo(30, 105);
  ctx.bezierCurveTo(30, 85, 36, 76, 44, 76);
  ctx.bezierCurveTo(52, 76, 58, 85, 58, 105);
  ctx.closePath();
  ctx.fillStyle =
    effectiveMode === "hold"
      ? gray(3)
      : effectiveMode === "exhale"
        ? gray(1)
        : gray(2);
  ctx.strokeStyle =
    effectiveMode === "hold"
      ? gray(15)
      : effectiveMode === "paused"
        ? gray(10)
        : gray(12);
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.fill();
  ctx.stroke();

  // 2. Chubby round chibi side-profile head (slightly fuller puffed cheek on Hold)
  ctx.beginPath();
  ctx.moveTo(44, 27);
  ctx.bezierCurveTo(58, 27, 66, 36, 67, 48);
  ctx.bezierCurveTo(73, 49, 73, 55, 67, 57); // cute button nose
  if (effectiveMode === "hold") {
    ctx.bezierCurveTo(70, 67, 61, 76, 44, 76); // puffed lower-right cheek
  } else {
    ctx.bezierCurveTo(66, 68, 57, 76, 44, 76);
  }
  ctx.bezierCurveTo(30, 76, 20, 66, 20, 51.5);
  ctx.bezierCurveTo(20, 37, 30, 27, 44, 27);
  ctx.closePath();
  ctx.fillStyle =
    effectiveMode === "hold"
      ? gray(4)
      : effectiveMode === "inhale"
        ? gray(3)
        : gray(2);
  ctx.strokeStyle =
    effectiveMode === "exhale"
      ? gray(12)
      : effectiveMode === "paused"
        ? gray(11)
        : gray(15);
  ctx.lineWidth = 2.6;
  ctx.lineJoin = "round";
  ctx.fill();
  ctx.stroke();

  // 3. Facial expression + airflow / stillness graphics (static per phase for zero-lag BLE dedup)
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (effectiveMode === "inhale") {
    // Cute dot eye
    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(55, 46, 2.9, 0, Math.PI * 2);
    ctx.fill();

    // Subtle inhale mouth notch
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(62, 63);
    ctx.quadraticCurveTo(65, 62, 65, 65);
    ctx.stroke();

    // 3 intake wind lines pulling LEFT into nose
    const drawLeftArrowLine = (y: number, xStart: number, xEnd: number, level: number) => {
      ctx.strokeStyle = gray(level);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xStart, y);
      ctx.lineTo(xEnd, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(xEnd + 6, y - 5);
      ctx.lineTo(xEnd - 3, y);
      ctx.lineTo(xEnd + 6, y + 5);
      ctx.stroke();
    };
    drawLeftArrowLine(41, 138, 84, 15);
    drawLeftArrowLine(57, 142, 82, 15);
    drawLeftArrowLine(73, 136, 86, 12);
  } else if (effectiveMode === "hold") {
    // Calm closed horizontal eye ─
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(50, 47);
    ctx.lineTo(59, 47);
    ctx.stroke();

    // Puffed cheek highlight arc ")" + tiny pinched mouth tick
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(55, 58);
    ctx.bezierCurveTo(61, 60, 61, 67, 55, 69);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(62, 63);
    ctx.lineTo(66, 63);
    ctx.stroke();

    // Serene concentric stillness rings
    ctx.fillStyle = gray(1);
    ctx.strokeStyle = gray(7);
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(112, 58, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = gray(3);
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(112, 58, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(112, 58, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (effectiveMode === "exhale") {
    // Relaxed blissful curved closed eye ◡
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(50, 45);
    ctx.quadraticCurveTo(54.5, 50, 59, 45);
    ctx.stroke();

    // Adorable hollow "o" mouth
    ctx.fillStyle = "#000000";
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(63, 63, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3 SF-Symbols-inspired wind curls flowing RIGHT
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(80, 48);
    ctx.lineTo(122, 48);
    ctx.bezierCurveTo(130, 48, 134, 44, 134, 39);
    ctx.bezierCurveTo(134, 34, 129, 31, 124, 33);
    ctx.bezierCurveTo(120, 35, 120, 39, 123, 41);
    ctx.stroke();

    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(80, 62);
    ctx.lineTo(140, 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(134, 56);
    ctx.lineTo(143, 62);
    ctx.lineTo(134, 68);
    ctx.stroke();

    ctx.strokeStyle = gray(12);
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(80, 76);
    ctx.lineTo(118, 76);
    ctx.bezierCurveTo(126, 76, 130, 80, 130, 85);
    ctx.bezierCurveTo(130, 90, 125, 93, 120, 91);
    ctx.bezierCurveTo(116, 89, 116, 85, 119, 83);
    ctx.stroke();
  } else if (effectiveMode === "paused") {
    // Calm closed horizontal eye + neutral mouth + subtle pause bars
    ctx.strokeStyle = gray(13);
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(50, 47);
    ctx.lineTo(59, 47);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(61, 63);
    ctx.lineTo(65, 63);
    ctx.stroke();

    ctx.strokeStyle = gray(9);
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(106, 46);
    ctx.lineTo(106, 70);
    ctx.moveTo(118, 46);
    ctx.lineTo(118, 70);
    ctx.stroke();
  } else {
    // Completed: blissful closed eye + soft smile + calm completion ring
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(50, 45);
    ctx.quadraticCurveTo(54.5, 50, 59, 45);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(60, 62);
    ctx.quadraticCurveTo(63.5, 65.5, 66.5, 62);
    ctx.stroke();

    ctx.fillStyle = gray(2);
    ctx.strokeStyle = gray(14);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(112, 58, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(105, 58.5);
    ctx.lineTo(110, 63.5);
    ctx.lineTo(120, 52.5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawEyeRestTarget(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress01: number,
  secondsLeft: number,
  secText?: string
): void {
  const cx = w / 2;
  const cy = h / 2 - 8;

  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.stroke();

  const p = Math.max(0, Math.min(1, progress01));
  ctx.strokeStyle = gray(14);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
  ctx.stroke();

  ctx.strokeStyle = gray(13);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy);
  ctx.quadraticCurveTo(cx, cy - 22, cx + 32, cy);
  ctx.quadraticCurveTo(cx, cy + 22, cx - 32, cy);
  ctx.stroke();

  const label = secText ?? `${secondsLeft}s`;
  ctx.fillStyle = gray(15);
  fitCanvasFontSize(ctx, label, 58, 18, 14, "bold");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy, 58);
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = gray(10);
  ctx.font = "bold 14px monospace";
  ctx.fillText("20-20-20", cx, h - 6);
}

/** Render an optical graphic to 4-bit quantized PNG bytes (`number[]`) for `updateImageRawData`. */
export async function renderOpticalTilePng(spec: OpticalGraphicSpec): Promise<number[] | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  drawOpticalGraphic(ctx, spec);
  quantizeCanvasTo4Bit(ctx, spec.width, spec.height);
  return canvasToPngBytes(canvas);
}

/** Draw the exact quantized graphic in emerald G2 phosphor green onto a visible Companion canvas. */
export function renderOpticalTileToCompanionCanvas(
  canvas: HTMLCanvasElement,
  spec: OpticalGraphicSpec
): void {
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  drawOpticalGraphic(ctx, spec);
  quantizeCanvasTo4Bit(ctx, spec.width, spec.height);
  tintGrayscaleToG2Green(ctx, spec.width, spec.height);
}
