import { formatLocalClock } from "./circadian";
import { formatSignedDelta } from "./pressureAir";
import type {
  AirQualitySnapshot,
  BarometricSnapshot,
  CircadianSnapshot,
  DailyCheckInEntry,
  FocusTimerStatus,
} from "./types";

/** 4-bit 16-level grayscale palette (0..15 -> 0..255 step 17). */
function gray(level: number): string {
  const c = Math.max(0, Math.min(15, Math.round(level))) * 17;
  return `rgb(${c},${c},${c})`;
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
    }
  | {
      kind: "heroCountdown";
      width: number;
      height: number;
      bigText: string;
      subText: string;
      accentLevel: number;
    }
  | {
      kind: "baroSparkline";
      width: number;
      height: number;
      baro: BarometricSnapshot | null;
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
      phase01: number;
      label: string;
    }
  | {
      kind: "eyeRest";
      width: number;
      height: number;
      progress01: number;
      secondsLeft: number;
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
      drawSolarHorizonArc(ctx, w, h, spec.circadian, spec.nowMs);
      break;
    case "heroCountdown":
      drawHeroCountdown(ctx, w, h, spec.bigText, spec.subText, spec.accentLevel);
      break;
    case "baroSparkline":
      drawBaroSparkline(ctx, w, h, spec.baro);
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
        spec.offHead
      );
      break;
    case "constellation":
      drawRhythmConstellation(ctx, w, h, spec.entry, spec.streak, spec.streakUnit);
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
      drawBreatheRing(ctx, w, h, spec.phase01, spec.label);
      break;
    case "eyeRest":
      drawEyeRestTarget(ctx, w, h, spec.progress01, spec.secondsLeft);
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
  nowMs: number
): void {
  drawFrameBorder(ctx, w, h, 3);
  const horizonY = h - 30;
  const leftX = 20;
  const rightX = w - 20;
  const spanX = rightX - leftX;
  const arcH = 82;

  // Cloud veil bars across top sky
  const cloudPct = circadian?.cloudCoverPct ?? 0;
  if (cloudPct >= 20) {
    const barCount = Math.max(1, Math.round(cloudPct / 22));
    ctx.strokeStyle = gray(cloudPct >= 75 ? 6 : 4);
    ctx.lineWidth = 2;
    for (let i = 0; i < barCount; i++) {
      const cy = 14 + i * 7;
      const cw = 34 + ((i * 19) % 44);
      const cx = 18 + ((i * 57) % (w - cw - 36));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + cw, cy);
      ctx.stroke();
    }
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
    // Soft concentric halo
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
    const moonX = rawSolarT < 0 ? leftX + 22 : rightX - 22;
    const moonY = horizonY + 12;
    ctx.strokeStyle = gray(10);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sunrise / Sunset clock labels along bottom
  const riseClk = formatLocalClock(circadian.sunriseMs, circadian.utcOffsetSeconds);
  const setClk = formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds);
  const cafClk = formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds);
  ctx.fillStyle = gray(10);
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "left";
  ctx.fillText(riseClk, 12, h - 9);
  ctx.textAlign = "center";
  ctx.fillStyle = gray(8);
  ctx.fillText(`CAF ${cafClk}`, w / 2, h - 9);
  ctx.textAlign = "right";
  ctx.fillStyle = gray(10);
  ctx.fillText(setClk, w - 12, h - 9);
}

function drawHeroCountdown(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bigText: string,
  subText: string,
  accentLevel: number
): void {
  drawFrameBorder(ctx, w, h, 4);
  // Subtle left vertical optical accent bar
  ctx.fillStyle = gray(Math.max(8, Math.min(15, accentLevel)));
  ctx.fillRect(8, 10, 4, h - 20);

  ctx.fillStyle = gray(15);
  ctx.font = "bold 30px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(bigText, 22, h * 0.42, w - 32);

  ctx.fillStyle = gray(9);
  ctx.font = "13px monospace";
  ctx.fillText(subText, 22, h * 0.78, w - 32);
  ctx.textBaseline = "alphabetic";
}

function drawBaroSparkline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baro: BarometricSnapshot | null
): void {
  drawFrameBorder(ctx, w, h, baro?.status === "DROP_ALERT" ? 8 : 3);

  const curStr = baro?.currentHpa != null ? `${baro.currentHpa.toFixed(1)} hPa` : "-- hPa";
  const d3Str = `3h ${formatSignedDelta(baro?.delta3h ?? null)}`;
  const d6Str = `6h ${formatSignedDelta(baro?.delta6h ?? null)}`;

  ctx.fillStyle = gray(15);
  ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(curStr, 12, 26);

  ctx.fillStyle = baro?.status === "DROP_ALERT" ? gray(14) : gray(9);
  ctx.font = "bold 12px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`${d3Str} | ${d6Str}`, w - 10, 24);

  const plotX = 14;
  const plotY = 40;
  const plotW = w - 28;
  const plotH = h - 62;

  // Horizontal subtle guide lines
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
    ctx.font = "12px monospace";
    ctx.textAlign = "center";
    ctx.fillText("12h trend syncing...", w / 2, plotY + plotH / 2);
    return;
  }

  const { normalized, min, max } = normalizeSparklineSeries(series);
  const pts = normalized.map((n, idx) => ({
    x: plotX + (plotW * idx) / Math.max(1, normalized.length - 1),
    y: plotY + plotH - n * plotH,
  }));

  // Shaded area fill under curve (stronger highlight on DROP_ALERT / WATCH)
  ctx.fillStyle =
    baro?.status === "DROP_ALERT" ? gray(5) : baro?.status === "WATCH" ? gray(4) : gray(2);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, plotY + plotH);
  for (const p of pts) ctx.lineTo(p.x, p.y);
  ctx.lineTo(pts[pts.length - 1].x, plotY + plotH);
  ctx.closePath();
  ctx.fill();

  // Sparkline curve
  ctx.strokeStyle = gray(14);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  // Glowing current endpoint dot
  const last = pts[pts.length - 1];
  ctx.fillStyle = gray(6);
  ctx.beginPath();
  ctx.arc(last.x, last.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = gray(15);
  ctx.beginPath();
  ctx.arc(last.x, last.y, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Axis footer labels (-12h .. NOW + min/max)
  ctx.fillStyle = gray(7);
  ctx.font = "11px monospace";
  ctx.textAlign = "left";
  ctx.fillText(`-12h (${min.toFixed(0)}-${max.toFixed(0)})`, 12, h - 8);
  ctx.textAlign = "right";
  ctx.fillText("NOW", w - 12, h - 8);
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

  // Semi-circular background track (180 deg: Math.PI -> 2*Math.PI)
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI, Math.PI * 2);
  ctx.stroke();

  // 6 EPA segment tick marks along the outer rim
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
    // Active filled arc
    ctx.strokeStyle = gray(aqi > 150 ? 15 : aqi > 100 ? 13 : 11);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, Math.PI + Math.PI * frac);
    ctx.stroke();

    // Outer rim needle marker (leaves center numeral completely unobstructed!)
    const nAng = Math.PI + Math.PI * frac;
    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(nAng) * r, cy + Math.sin(nAng) * r, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Unobstructed oversized center numeral
  ctx.fillStyle = gray(15);
  ctx.font = "bold 32px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(aqi !== null ? String(aqi) : "--", cx, cy - 8);

  // Label & PM2.5 cleanly below center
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
  offHead: boolean
): void {
  drawFrameBorder(ctx, w, h, status === "running" ? 6 : 3);
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.37;

  // Base ring track
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // 12 subtle clock dial ticks
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12 - Math.PI / 2;
    ctx.strokeStyle = gray(i % 3 === 0 ? 7 : 4);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
    ctx.lineTo(cx + Math.cos(a) * (r + 10), cy + Math.sin(a) * (r + 10));
    ctx.stroke();
  }

  const p = Math.max(0, Math.min(1, progress01));
  if (p > 0.005) {
    const start = -Math.PI / 2;
    const end = start + Math.PI * 2 * p;
    ctx.strokeStyle = status === "running" ? gray(15) : status === "paused" ? gray(9) : gray(13);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.stroke();

    // Bright head pip
    ctx.fillStyle = gray(15);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(end) * r, cy + Math.sin(end) * r, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = gray(15);
  ctx.font = "bold 24px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(centerLabel, cx, cy - 6);

  ctx.fillStyle = offHead ? gray(12) : gray(8);
  ctx.font = "bold 11px monospace";
  ctx.fillText(subLabel, cx, cy + 16);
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

  // Connecting constellation lines
  for (let i = 0; i < 2; i++) {
    const bothDone = flags[i] && flags[i + 1];
    ctx.strokeStyle = bothDone ? gray(13) : gray(4);
    ctx.lineWidth = bothDone ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(xs[i] + 12, cy);
    ctx.lineTo(xs[i + 1] - 12, cy);
    ctx.stroke();
  }

  // 3 celestial nodes (glowing star-dot if checked, hollow ring if unchecked)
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

  // Right streak counter
  ctx.fillStyle = gray(15);
  ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(`${streak}${streakUnit}`, w - 14, cy);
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

  // Outer solar ring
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

  // Inner focus ring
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

function drawBreatheRing(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  phase01: number,
  label: string
): void {
  drawFrameBorder(ctx, w, h, 4);
  const cx = w / 2;
  const cy = h / 2;
  const maxR = 54;
  const minR = 16;
  const r = minR + (maxR - minR) * Math.max(0, Math.min(1, phase01));

  // Outer reference ring
  ctx.strokeStyle = gray(3);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.stroke();

  // Pulsing concentric halos
  ctx.fillStyle = gray(3);
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = gray(15);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = gray(13);
  ctx.font = "bold 13px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy);
  ctx.textBaseline = "alphabetic";
}

function drawEyeRestTarget(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress01: number,
  secondsLeft: number
): void {
  drawFrameBorder(ctx, w, h, 5);
  const cx = w / 2;
  const cy = h / 2 - 4;

  // Outer 20s progress ring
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

  // Calm geometric eye outline
  ctx.strokeStyle = gray(13);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.quadraticCurveTo(cx, cy - 24, cx + 34, cy);
  ctx.quadraticCurveTo(cx, cy + 24, cx - 34, cy);
  ctx.stroke();

  // Center pupil / countdown seconds
  ctx.fillStyle = gray(15);
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${secondsLeft}s`, cx, cy);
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
