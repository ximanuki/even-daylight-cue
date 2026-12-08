import { formatLocalClock } from "./circadian";
import { formatSignedDelta } from "./pressureAir";
import type {
  AirQualitySnapshot,
  BarometricSnapshot,
  Breathe60Phase,
  Breathe60Status,
  CircadianSnapshot,
  DailyCheckInEntry,
  FocusSessionMode,
  FocusTimerStatus,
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
      kind: "compactBaroAqiPill";
      width: number;
      height: number;
      baro: BarometricSnapshot | null;
      air: AirQualitySnapshot | null;
      baroBadgeText: string;
      aqiTierText: string;
      cueText: string;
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
      kind: "aqiGauge";
      width: number;
      height: number;
      air: AirQualitySnapshot | null;
      tierText: string;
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
    }
  | {
      kind: "miniDial";
      width: number;
      height: number;
      solarProgress01: number;
      focusProgress01: number;
      focusRunning: boolean;
      dropAlert: boolean;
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
      drawSolarHorizonArc(ctx, w, h, spec.circadian, spec.nowMs, spec.cloudLabel);
      break;
    case "heroCountdown":
      drawHeroCountdown(ctx, w, h, spec.topLabel, spec.bigText, spec.subText, spec.accentLevel);
      break;
    case "compactBaroAqiPill":
      drawCompactBaroAqiPill(
        ctx,
        w,
        h,
        spec.baro,
        spec.air,
        spec.baroBadgeText,
        spec.aqiTierText,
        spec.cueText
      );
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
    case "aqiGauge":
      drawAqiRadialMeter(ctx, w, h, spec.air, spec.tierText);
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
        spec.waterGoal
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
        spec.dropAlert
      );
      break;
    case "breatheRing":
      drawBreatheCharacter(
        ctx,
        w,
        h,
        spec.phase,
        spec.status,
        spec.phase01,
        spec.phaseSecondsLeft ?? 4,
        spec.subLabel
      );
      break;
    case "eyeRest":
      drawEyeRestTarget(ctx, w, h, spec.progress01, spec.secondsLeft, spec.secText);
      break;
  }
}

function drawFrameBorder(ctx: CanvasRenderingContext2D, w: number, h: number, level = 3): void {
  ctx.strokeStyle = gray(level);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, w - 1, h - 1, 7);
  ctx.stroke();
}

function drawSolarHorizonArc(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  circadian: CircadianSnapshot | null,
  nowMs: number,
  cloudLabel?: string
): void {
  drawFrameBorder(ctx, w, h, 3);
  const horizonY = h - 28;
  const leftX = 20;
  const rightX = w - 20;
  const spanX = rightX - leftX;
  const arcH = 82;

  // Cloud veil bars across upper sky
  const cloudPct = circadian?.cloudCoverPct ?? 0;
  if (cloudPct >= 20) {
    const barCount = Math.max(1, Math.min(3, Math.round(cloudPct / 30)));
    ctx.strokeStyle = gray(cloudPct >= 75 ? 6 : 4);
    ctx.lineWidth = 2;
    for (let i = 0; i < barCount; i++) {
      const cy = 14 + i * 7;
      const cw = 32 + ((i * 19) % 40);
      const cx = 16 + ((i * 49) % Math.max(20, w - cw - 84));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + cw, cy);
      ctx.stroke();
    }
  }

  // Subtle cloud % tag top-right
  if (circadian) {
    ctx.fillStyle = gray(8);
    ctx.font = "11px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`${cloudLabel ?? "CLD"} ${circadian.cloudCoverPct}%`, w - 10, 17);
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
    ctx.fillStyle = gray(8);
    ctx.font = "13px monospace";
    ctx.textAlign = "center";
    ctx.fillText("SOLAR ARC SYNCING...", w / 2, horizonY - 34);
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

  // Caffeine Cutoff radial tick on arc
  const cafPt = pointOnArc(tCaf);
  ctx.strokeStyle = gray(14);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cafPt.x, cafPt.y - 9);
  ctx.lineTo(cafPt.x, cafPt.y + 9);
  ctx.stroke();

  // Sunrise & Sunset endpoint pips
  for (const endX of [leftX, rightX]) {
    ctx.fillStyle = gray(9);
    ctx.beginPath();
    ctx.arc(endX, horizonY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Current Sun Orb (or dim night orb below horizon)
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
    // Tuck night orb cleanly into the open gap between CAF clock and Sunrise/Sunset clocks
    const moonX = rawSolarT < 0 ? 78 : 212;
    const moonY = horizonY + 11;
    ctx.strokeStyle = gray(10);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sunrise / CAF / Sunset clock labels along bottom
  const riseClk = formatLocalClock(circadian.sunriseMs, circadian.utcOffsetSeconds);
  const setClk = formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds);
  const cafClk = formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds);
  ctx.fillStyle = gray(10);
  ctx.font = "bold 11.5px monospace";
  ctx.textAlign = "left";
  ctx.fillText(riseClk, 10, h - 8);
  ctx.textAlign = "center";
  ctx.fillStyle = gray(8);
  ctx.fillText(`CAF ~${cafClk}`, w / 2, h - 8);
  ctx.textAlign = "right";
  ctx.fillStyle = gray(10);
  ctx.fillText(setClk, w - 10, h - 8);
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
  drawFrameBorder(ctx, w, h, 4);
  // Subtle left vertical optical accent bar
  ctx.fillStyle = gray(Math.max(8, Math.min(15, accentLevel)));
  ctx.fillRect(8, 10, 4, h - 20);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const maxW = w - 30;
  if (topLabel) {
    ctx.fillStyle = gray(10);
    fitCanvasFontSize(ctx, topLabel, maxW, 12, 10, "bold");
    ctx.fillText(topLabel, 20, 17, maxW);

    ctx.fillStyle = gray(15);
    fitCanvasFontSize(ctx, bigText, maxW, 28, 18, "bold");
    ctx.fillText(bigText, 20, h * 0.52, maxW);

    ctx.fillStyle = gray(9);
    fitCanvasFontSize(ctx, subText, maxW, 11.5, 9.5, "600");
    ctx.fillText(subText, 20, h - 13, maxW);
  } else {
    ctx.fillStyle = gray(15);
    fitCanvasFontSize(ctx, bigText, maxW, 30, 18, "bold");
    ctx.fillText(bigText, 20, h * 0.42, maxW);

    ctx.fillStyle = gray(9);
    fitCanvasFontSize(ctx, subText, maxW, 12.5, 9.5, "600");
    ctx.fillText(subText, 20, h * 0.78, maxW);
  }
  ctx.textBaseline = "alphabetic";
}

function drawCompactBaroAqiPill(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baro: BarometricSnapshot | null,
  air: AirQualitySnapshot | null,
  baroBadgeText: string,
  aqiTierText: string,
  cueText: string
): void {
  const isAlert = baro?.status === "DROP_ALERT";
  const isWatch = baro?.status === "WATCH";
  drawFrameBorder(ctx, w, h, isAlert ? 8 : isWatch ? 6 : 4);

  // Row 1: Pressure + 3h delta on left, high-contrast status badge on right
  const hpaStr = baro?.currentHpa != null ? `${baro.currentHpa.toFixed(1)} hPa` : "-- hPa";
  const deltaArrow =
    baro?.delta3h == null
      ? ""
      : baro.delta3h <= -0.5
        ? ` ↓${formatSignedDelta(baro.delta3h)}`
        : baro.delta3h >= 0.5
          ? ` ↑${formatSignedDelta(baro.delta3h)}`
          : ` ${formatSignedDelta(baro.delta3h)}`;

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = gray(15);
  ctx.font = "bold 16px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(hpaStr, 11, 21, 108);

  if (deltaArrow) {
    ctx.fillStyle = isAlert ? gray(15) : gray(11);
    ctx.font = "bold 12.5px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(deltaArrow.trim(), 114, 21, 66);
  }

  // Inverted badge for DROP_ALERT / WATCH; bordered pill for STABLE / RISING
  const badgeText = baroBadgeText.slice(0, 12);
  ctx.font = "bold 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
  const measured = Math.min(88, Math.max(54, Math.ceil(ctx.measureText(badgeText).width) + 14));
  const bx = w - measured - 9;
  const by = 9;
  const bh = 23;

  if (isAlert || isWatch) {
    ctx.fillStyle = gray(isAlert ? 14 : 11);
    ctx.beginPath();
    ctx.roundRect(bx, by, measured, bh, 5);
    ctx.fill();
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.fillText(badgeText, bx + measured / 2, by + bh / 2 + 0.5, measured - 8);
  } else {
    ctx.strokeStyle = gray(7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, measured, bh, 5);
    ctx.stroke();
    ctx.fillStyle = gray(12);
    ctx.textAlign = "center";
    ctx.fillText(badgeText, bx + measured / 2, by + bh / 2 + 0.5, measured - 8);
  }

  // Subtle horizontal divider
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, 41);
  ctx.lineTo(w - 10, 41);
  ctx.stroke();

  // Row 2: AQI & PM2.5
  const aqiStr = air?.usAqi != null ? `AQI ${air.usAqi} ${aqiTierText}` : "AQI --";
  const pmStr = air?.pm25 != null ? `PM2.5 ${air.pm25.toFixed(1)}` : "PM2.5 --";

  ctx.textAlign = "left";
  ctx.fillStyle = gray(13);
  ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(aqiStr, 11, 61, 162);

  ctx.textAlign = "right";
  ctx.fillStyle = gray(10);
  ctx.font = "12px monospace";
  ctx.fillText(pmStr, w - 11, 61, 92);

  // Row 3: Compact non-medical wellness cue
  ctx.textAlign = "left";
  ctx.fillStyle = gray(8);
  ctx.font = "11.5px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(cueText, 11, h - 15, w - 22);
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
  drawFrameBorder(ctx, w, h, baro?.status === "DROP_ALERT" ? 8 : 3);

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

function drawAqiRadialMeter(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  air: AirQualitySnapshot | null,
  tierText: string
): void {
  drawFrameBorder(ctx, w, h, 3);
  const cx = w / 2;
  const cy = h - 38;
  const r = 68;

  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i <= 6; i++) {
    const ang = Math.PI + (Math.PI * i) / 6;
    ctx.strokeStyle = gray(6);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * (r - 6), cy + Math.sin(ang) * (r - 6));
    ctx.lineTo(cx + Math.cos(ang) * (r + 8), cy + Math.sin(ang) * (r + 8));
    ctx.stroke();
  }

  const aqi = air?.usAqi ?? null;
  const frac = aqi !== null ? Math.max(0, Math.min(1, aqi / 300)) : 0;

  if (aqi !== null) {
    ctx.strokeStyle = gray(aqi > 150 ? 15 : aqi > 100 ? 13 : 11);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI + Math.PI * frac);
    ctx.stroke();

    const nAng = Math.PI + Math.PI * frac;
    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(nAng) * r, cy + Math.sin(nAng) * r, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = gray(15);
  ctx.font = "bold 32px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(aqi !== null ? String(aqi) : "--", cx, cy - 8);

  ctx.fillStyle = gray(10);
  ctx.font = "bold 12px monospace";
  ctx.fillText(`AQI ${tierText}`, cx, cy + 14);

  ctx.fillStyle = gray(8);
  ctx.font = "11px monospace";
  const pmStr = air?.pm25 != null ? `PM2.5 ${air.pm25.toFixed(1)} ug/m3` : "PM2.5 --";
  ctx.fillText(pmStr, cx, h - 8);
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
  drawFrameBorder(ctx, w, h, isBreak ? 7 : status === "running" ? 6 : 3);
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
  ctx.font = "bold 23px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(centerLabel, cx, cy - 6, r * 1.65);

  ctx.fillStyle = isBreak ? gray(13) : offHead ? gray(12) : gray(8);
  ctx.font = "bold 11px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(subLabel, cx, cy + 16, r * 1.7);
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
  drawFrameBorder(ctx, w, h, 3);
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
  waterGoal: number
): void {
  drawFrameBorder(ctx, w, h, 3);
  const cx = 25;
  const ys = [24, 54, 84];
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
      ctx.arc(cx, y, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gray(15);
      ctx.beginPath();
      ctx.arc(cx, y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = gray(7);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, y, 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = done ? gray(14) : gray(8);
    ctx.font = done
      ? "bold 12.5px -apple-system, BlinkMacSystemFont, sans-serif"
      : "12px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(nodeLabels[idx], 44, y, w - 52);
  });

  // Divider above hydration progress bar
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, 102);
  ctx.lineTo(w - 10, 102);
  ctx.stroke();

  // Water progress label & count
  const safeGoal = Math.max(1, waterGoal);
  const ratio = Math.max(0, Math.min(1, waterCups / safeGoal));
  ctx.fillStyle = gray(12);
  ctx.font = "bold 11.5px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(waterLabel, 11, 115, 76);

  ctx.fillStyle = waterCups >= safeGoal ? gray(15) : gray(11);
  ctx.font = "bold 11.5px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`${waterCups}/${safeGoal}`, w - 11, 115);

  // Horizontal progress bar track + fill
  const barX = 11;
  const barY = 125;
  const barW = w - 22;
  const barH = 9;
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

function drawMiniSummaryDial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  solarProgress01: number,
  focusProgress01: number,
  focusRunning: boolean,
  dropAlert: boolean
): void {
  drawFrameBorder(ctx, w, h, dropAlert ? 8 : 4);
  const cx = w / 2;
  const cy = h / 2;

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
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 32, 0, Math.PI * 2);
  ctx.stroke();

  if (focusProgress01 > 0.01) {
    ctx.strokeStyle = focusRunning ? gray(15) : gray(10);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * focusProgress01);
    ctx.stroke();
  }

  ctx.fillStyle = gray(14);
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(dropAlert ? "DROP!" : focusRunning ? "RUN" : "CUE", cx, cy);
  ctx.textBaseline = "alphabetic";
}

/**
 * Draw crisp vector icon at (cx, cy) inside the bottom phase cue bar so Canvas never
 * relies on system Unicode glyphs for arrows or concentric rings.
 */
function drawBottomPhaseVectorIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  kind: "inhale" | "hold" | "exhale" | "paused" | "completed",
  level: number
): void {
  ctx.save();
  ctx.strokeStyle = gray(level);
  ctx.fillStyle = gray(level);
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (kind === "inhale") {
    // Left arrow ←
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy);
    ctx.lineTo(cx - 5, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 1, cy - 4);
    ctx.lineTo(cx - 5.5, cy);
    ctx.lineTo(cx - 1, cy + 4);
    ctx.stroke();
  } else if (kind === "hold") {
    // Concentric dot ◎
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(cx, cy, 5.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "exhale") {
    // Right arrow →
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx + 5, cy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 1, cy - 4);
    ctx.lineTo(cx + 5.5, cy);
    ctx.lineTo(cx + 1, cy + 4);
    ctx.stroke();
  } else if (kind === "paused") {
    // Pause bars ||
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 2.5, cy - 4.5);
    ctx.lineTo(cx - 2.5, cy + 4.5);
    ctx.moveTo(cx + 2.5, cy - 4.5);
    ctx.lineTo(cx + 2.5, cy + 4.5);
    ctx.stroke();
  } else {
    // Completed checkmark
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 0.5);
    ctx.lineTo(cx - 1.5, cy + 4);
    ctx.lineTo(cx + 5.5, cy - 4);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Approved Option A ("Chubby Round Chibi Side Profile" / まん丸デフォルメ横顔キャラ)
 * drawn natively at 160x144 in 4-bit 16-level grayscale for Even G2 & Companion HUD mirror.
 */
function drawBreatheCharacter(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  phase: Breathe60Phase,
  status: Breathe60Status,
  phase01: number,
  phaseSecondsLeft: number,
  subLabel: string
): void {
  drawFrameBorder(ctx, w, h, status === "running" ? 7 : 4);

  const clamped = Math.max(0, Math.min(1, phase01));
  const isPaused = status === "paused";
  const isCompleted = status === "completed";
  const effectiveMode: "inhale" | "hold" | "exhale" | "paused" | "completed" = isCompleted
    ? "completed"
    : isPaused
      ? "paused"
      : phase;

  ctx.save();
  if (w !== 160 || h !== 144) {
    ctx.scale(w / 160, h / 144);
  }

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

  // 3. Facial expression + airflow / stillness graphics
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

    // 3 intake wind lines pulling LEFT into nose (gentle 1Hz leftward pull)
    const dx = Math.round((1 - clamped) * 5) - 1; // +4 -> -1
    const drawLeftArrowLine = (y: number, xStart: number, xEnd: number, level: number) => {
      ctx.strokeStyle = gray(level);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(xStart + dx, y);
      ctx.lineTo(xEnd + dx, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(xEnd + 6 + dx, y - 5);
      ctx.lineTo(xEnd - 3 + dx, y);
      ctx.lineTo(xEnd + 6 + dx, y + 5);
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

    // Serene concentric stillness rings (gentle 1Hz outer halo pulse)
    const haloPulse = phaseSecondsLeft % 2 === 0 ? 1.4 : 0;
    const outerR = 19.2 + haloPulse;

    ctx.fillStyle = gray(1);
    ctx.strokeStyle = gray(7);
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(112, 58, outerR, 0, Math.PI * 2);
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

    // 3 SF-Symbols-inspired wind curls flowing RIGHT (gentle rightward flow across 6s)
    const exhaleProg = 1 - clamped;
    const dx = Math.round(exhaleProg * 6) - 2; // -2 -> +4

    // Top upward curl
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(80 + dx, 48);
    ctx.lineTo(122 + dx, 48);
    ctx.bezierCurveTo(130 + dx, 48, 134 + dx, 44, 134 + dx, 39);
    ctx.bezierCurveTo(134 + dx, 34, 129 + dx, 31, 124 + dx, 33);
    ctx.bezierCurveTo(120 + dx, 35, 120 + dx, 39, 123 + dx, 41);
    ctx.stroke();

    // Center straight arrow
    ctx.strokeStyle = gray(15);
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(80 + dx, 62);
    ctx.lineTo(140 + dx, 62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(134 + dx, 56);
    ctx.lineTo(143 + dx, 62);
    ctx.lineTo(134 + dx, 68);
    ctx.stroke();

    // Bottom downward curl
    ctx.strokeStyle = gray(12);
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(80 + dx, 76);
    ctx.lineTo(118 + dx, 76);
    ctx.bezierCurveTo(126 + dx, 76, 130 + dx, 80, 130 + dx, 85);
    ctx.bezierCurveTo(130 + dx, 90, 125 + dx, 93, 120 + dx, 91);
    ctx.bezierCurveTo(116 + dx, 89, 116 + dx, 85, 119 + dx, 83);
    ctx.stroke();
  } else if (effectiveMode === "paused") {
    // Calm closed horizontal eye + neutral mouth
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

    // Subtle pause cue bars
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

  // 4. Bottom vector phase icon + live countdown seconds (zero Unicode font dependency)
  const bottomLevel =
    effectiveMode === "exhale"
      ? 12
      : effectiveMode === "paused"
        ? 10
        : effectiveMode === "completed"
          ? 14
          : 15;
  const labelText = subLabel || "4s";
  ctx.font = `600 13.5px ${CJK_SANS_FONT}`;
  const measuredW = Math.ceil(ctx.measureText(labelText).width);
  const iconW = 14;
  const gap = 6;
  const totalW = iconW + gap + measuredW;
  const startX = Math.round((160 - totalW) / 2);
  const footY = 128;

  drawBottomPhaseVectorIcon(ctx, startX + 7, footY, effectiveMode, bottomLevel);

  ctx.fillStyle = gray(bottomLevel);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(labelText, startX + iconW + gap, footY + 0.5);
  ctx.textBaseline = "alphabetic";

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
  drawFrameBorder(ctx, w, h, 5);
  const cx = w / 2;
  const cy = h / 2 - 4;

  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();

  const p = Math.max(0, Math.min(1, progress01));
  ctx.strokeStyle = gray(14);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
  ctx.stroke();

  ctx.strokeStyle = gray(13);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.quadraticCurveTo(cx, cy - 24, cx + 34, cy);
  ctx.quadraticCurveTo(cx, cy + 24, cx - 34, cy);
  ctx.stroke();

  const label = secText ?? `${secondsLeft}s`;
  ctx.fillStyle = gray(15);
  fitCanvasFontSize(ctx, label, 56, 17, 12, "bold");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy, 56);
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = gray(9);
  ctx.font = "11px monospace";
  ctx.fillText("20-20-20", cx, h - 8);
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
