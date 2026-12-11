/**
 * Zero-dependency pure TypeScript 8-bit monochrome RGBA PNG encoder &
 * high-contrast waveguide rasterizer for Even G2 Dashboard Widgets.
 *
 * Contract:
 * - Transparent background (R=0, G=0, B=0, A=0 -> unlit black on Even G2)
 * - Every lit pixel strictly satisfies R === G === B (non_gray_pixels === 0)
 * - Returns raw base64 PNG strings (starts with "iVBORw0KGgo...", NO "data:" prefix)
 * - RFC 1950/1951 fixed-Huffman LZ77 zlib compression keeps PNGs ~0.4-1.2 KB each
 */

// ---------------------------------------------------------------------------
// CRC-32 & Adler-32
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

// ---------------------------------------------------------------------------
// RFC 1951 Fixed-Huffman LZ77 Deflate (Zlib-wrapped)
// ---------------------------------------------------------------------------

const LEN_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
  35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
];
const LEN_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];

function reverseBits(val: number, len: number): number {
  let out = 0;
  for (let i = 0; i < len; i++) {
    out = (out << 1) | ((val >>> i) & 1);
  }
  return out;
}

const FIXED_LIT_CODE = new Uint16Array(288);
const FIXED_LIT_LEN = new Uint8Array(288);
(() => {
  for (let i = 0; i <= 143; i++) {
    FIXED_LIT_CODE[i] = reverseBits(0x30 + i, 8);
    FIXED_LIT_LEN[i] = 8;
  }
  for (let i = 144; i <= 255; i++) {
    FIXED_LIT_CODE[i] = reverseBits(0x190 + (i - 144), 9);
    FIXED_LIT_LEN[i] = 9;
  }
  for (let i = 256; i <= 279; i++) {
    FIXED_LIT_CODE[i] = reverseBits(i - 256, 7);
    FIXED_LIT_LEN[i] = 7;
  }
  for (let i = 280; i <= 287; i++) {
    FIXED_LIT_CODE[i] = reverseBits(0xc0 + (i - 280), 8);
    FIXED_LIT_LEN[i] = 8;
  }
})();

const FIXED_DIST_CODE = new Uint8Array(30);
(() => {
  for (let i = 0; i < 30; i++) {
    FIXED_DIST_CODE[i] = reverseBits(i, 5);
  }
})();

function zlibDeflateFixed(raw: Uint8Array): Uint8Array {
  const out: number[] = [0x78, 0x01]; // zlib header: deflate, 32K window, FCHECK valid
  let bitBuf = 0;
  let bitCount = 0;

  const writeBits = (val: number, len: number): void => {
    bitBuf |= val << bitCount;
    bitCount += len;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  };

  // BFINAL = 1, BTYPE = 01 (fixed Huffman)
  writeBits(1, 1);
  writeBits(1, 2);

  // Hash-chain LZ77 (3-byte key, window up to 4096 bytes)
  const HASH_SIZE = 4096;
  const head = new Int32Array(HASH_SIZE).fill(-1);
  const prev = new Int32Array(raw.length).fill(-1);

  const hash3 = (pos: number): number =>
    (((raw[pos] << 8) ^ (raw[pos + 1] << 4) ^ raw[pos + 2]) & (HASH_SIZE - 1));

  let i = 0;
  const n = raw.length;
  while (i < n) {
    let bestLen = 0;
    let bestDist = 0;

    if (i + 2 < n) {
      const h = hash3(i);
      let candidate = head[h];
      prev[i] = candidate;
      head[h] = i;

      let checks = 0;
      while (candidate >= 0 && i - candidate <= 4096 && checks < 24) {
        checks++;
        if (
          raw[candidate] === raw[i] &&
          raw[candidate + 1] === raw[i + 1] &&
          raw[candidate + 2] === raw[i + 2]
        ) {
          let matchLen = 3;
          const maxLen = Math.min(258, n - i);
          while (matchLen < maxLen && raw[candidate + matchLen] === raw[i + matchLen]) {
            matchLen++;
          }
          if (matchLen > bestLen) {
            bestLen = matchLen;
            bestDist = i - candidate;
            if (bestLen >= 64) break;
          }
        }
        candidate = prev[candidate];
      }
    }

    if (bestLen >= 3) {
      // Emit length code
      let lIdx = 0;
      while (lIdx + 1 < LEN_BASE.length && LEN_BASE[lIdx + 1] <= bestLen) {
        lIdx++;
      }
      const litSym = 257 + lIdx;
      writeBits(FIXED_LIT_CODE[litSym], FIXED_LIT_LEN[litSym]);
      if (LEN_EXTRA[lIdx] > 0) {
        writeBits(bestLen - LEN_BASE[lIdx], LEN_EXTRA[lIdx]);
      }

      // Emit distance code
      let dIdx = 0;
      while (dIdx + 1 < DIST_BASE.length && DIST_BASE[dIdx + 1] <= bestDist) {
        dIdx++;
      }
      writeBits(FIXED_DIST_CODE[dIdx], 5);
      if (DIST_EXTRA[dIdx] > 0) {
        writeBits(bestDist - DIST_BASE[dIdx], DIST_EXTRA[dIdx]);
      }

      // Populate hash for skipped bytes
      const endPos = Math.min(i + bestLen, n - 2);
      for (let p = i + 1; p < endPos; p++) {
        const h = hash3(p);
        prev[p] = head[h];
        head[h] = p;
      }
      i += bestLen;
    } else {
      const b = raw[i];
      writeBits(FIXED_LIT_CODE[b], FIXED_LIT_LEN[b]);
      i++;
    }
  }

  // End-of-block symbol (256)
  writeBits(FIXED_LIT_CODE[256], FIXED_LIT_LEN[256]);
  if (bitCount > 0) {
    out.push(bitBuf & 0xff);
  }

  // Adler-32 trailer
  const checksum = adler32(raw);
  out.push((checksum >>> 24) & 0xff);
  out.push((checksum >>> 16) & 0xff);
  out.push((checksum >>> 8) & 0xff);
  out.push(checksum & 0xff);

  return new Uint8Array(out);
}

// ---------------------------------------------------------------------------
// PNG Packaging & Base64
// ---------------------------------------------------------------------------

function writeU32BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  writeU32BE(chunk, 0, data.length);
  chunk[4] = type.charCodeAt(0);
  chunk[5] = type.charCodeAt(1);
  chunk[6] = type.charCodeAt(2);
  chunk[7] = type.charCodeAt(3);
  chunk.set(data, 8);
  const crc = crc32(chunk, 4, 8 + data.length);
  writeU32BE(chunk, 8 + data.length, crc);
  return chunk;
}

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function bytesToBase64(bytes: Uint8Array): string {
  let out = "";
  let i = 0;
  const len = bytes.length;
  while (i + 2 < len) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out +=
      B64_CHARS[(n >>> 18) & 63] +
      B64_CHARS[(n >>> 12) & 63] +
      B64_CHARS[(n >>> 6) & 63] +
      B64_CHARS[n & 63];
    i += 3;
  }
  const rem = len - i;
  if (rem === 1) {
    const n = bytes[i] << 16;
    out += B64_CHARS[(n >>> 18) & 63] + B64_CHARS[(n >>> 12) & 63] + "==";
  } else if (rem === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out +=
      B64_CHARS[(n >>> 18) & 63] +
      B64_CHARS[(n >>> 12) & 63] +
      B64_CHARS[(n >>> 6) & 63] +
      "=";
  }
  return out;
}

export function encodeRgbaPng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const stride = width * 4;
  const scanlines = new Uint8Array(height * (1 + stride));
  for (let y = 0; y < height; y++) {
    const rowOut = y * (1 + stride);
    scanlines[rowOut] = 0; // Filter type 0 (None)
    scanlines.set(rgba.subarray(y * stride, (y + 1) * stride), rowOut + 1);
  }

  const ihdr = new Uint8Array(13);
  writeU32BE(ihdr, 0, width);
  writeU32BE(ihdr, 4, height);
  ihdr[8] = 8; // bit depth 8
  ihdr[9] = 6; // color type 6 = RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idatData = zlibDeflateFixed(scanlines);
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makeChunk("IHDR", ihdr);
  const idatChunk = makeChunk("IDAT", idatData);
  const iendChunk = makeChunk("IEND", new Uint8Array(0));

  const png = new Uint8Array(sig.length + ihdrChunk.length + idatChunk.length + iendChunk.length);
  let off = 0;
  png.set(sig, off);
  off += sig.length;
  png.set(ihdrChunk, off);
  off += ihdrChunk.length;
  png.set(idatChunk, off);
  off += idatChunk.length;
  png.set(iendChunk, off);
  return png;
}

// ---------------------------------------------------------------------------
// Monochrome Grayscale Rasterizer (Strict R === G === B, Transparent BG)
// ---------------------------------------------------------------------------

export class GrayCanvas {
  readonly rgba: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number
  ) {
    this.rgba = new Uint8Array(width * height * 4);
  }

  /** Blend a monochrome gray pixel (0..255) with coverage (0..1) using max-luminance composite. */
  blendPixel(x: number, y: number, lum: number, cov = 1): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height || cov <= 0.02) return;
    const idx = (iy * this.width + ix) * 4;
    const clampedLum = Math.max(0, Math.min(255, Math.round(lum)));
    const alpha = Math.max(0, Math.min(255, Math.round(cov * 255)));

    const oldLum = this.rgba[idx];
    const oldAlpha = this.rgba[idx + 3];
    const oldEff = oldLum * oldAlpha;
    const newEff = clampedLum * alpha;

    if (newEff >= oldEff) {
      this.rgba[idx] = clampedLum;
      this.rgba[idx + 1] = clampedLum;
      this.rgba[idx + 2] = clampedLum;
      this.rgba[idx + 3] = Math.max(oldAlpha, alpha);
    }
  }

  /** Erase pixels inside a circle back to full transparency (for crescent moon cutouts). */
  eraseCircle(cx: number, cy: number, radius: number): void {
    const minX = Math.max(0, Math.floor(cx - radius - 1));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius + 1));
    const minY = Math.max(0, Math.floor(cy - radius - 1));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + radius + 1));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= radius) {
          const idx = (y * this.width + x) * 4;
          this.rgba[idx] = 0;
          this.rgba[idx + 1] = 0;
          this.rgba[idx + 2] = 0;
          this.rgba[idx + 3] = 0;
        }
      }
    }
  }

  fillRect(x: number, y: number, w: number, h: number, lum: number): void {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.blendPixel(px, py, lum, 1);
      }
    }
  }

  fillCircle(cx: number, cy: number, radius: number, lum: number): void {
    const minX = Math.max(0, Math.floor(cx - radius - 1));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius + 1));
    const minY = Math.max(0, Math.floor(cy - radius - 1));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + radius + 1));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= radius - 0.4) {
          this.blendPixel(x, y, lum, 1);
        } else if (d < radius + 0.6) {
          const cov = Math.max(0, Math.min(1, radius + 0.6 - d));
          this.blendPixel(x, y, lum, cov);
        }
      }
    }
  }

  drawSegment(x0: number, y0: number, x1: number, y1: number, thickness: number, lum: number): void {
    const half = Math.max(0.5, thickness / 2);
    const minX = Math.max(0, Math.floor(Math.min(x0, x1) - half - 1));
    const maxX = Math.min(this.width - 1, Math.ceil(Math.max(x0, x1) + half + 1));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1) - half - 1));
    const maxY = Math.min(this.height - 1, Math.ceil(Math.max(y0, y1) + half + 1));

    const dx = x1 - x0;
    const dy = y1 - y0;
    const lenSq = dx * dx + dy * dy;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        let t = 0;
        if (lenSq > 1e-6) {
          t = ((x - x0) * dx + (y - y0) * dy) / lenSq;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
        }
        const px = x0 + t * dx;
        const py = y0 + t * dy;
        const dist = Math.hypot(x - px, y - py);
        if (dist <= half - 0.35) {
          this.blendPixel(x, y, lum, 1);
        } else if (dist < half + 0.65) {
          const cov = Math.max(0, Math.min(1, half + 0.65 - dist));
          this.blendPixel(x, y, lum, cov);
        }
      }
    }
  }

  drawDashedHorizontal(x0: number, x1: number, y: number, dash: number, gap: number, lum: number): void {
    const py = Math.round(y);
    let x = Math.round(x0);
    const end = Math.round(x1);
    while (x <= end) {
      const segEnd = Math.min(end, x + dash - 1);
      for (let px = x; px <= segEnd; px++) {
        this.blendPixel(px, py, lum, 1);
      }
      x += dash + gap;
    }
  }

  toPngBase64(): string {
    return bytesToBase64(encodeRgbaPng(this.width, this.height, this.rgba));
  }
}

// ---------------------------------------------------------------------------
// Dynamic Even G2 Widget Graphics (Strict 20..100 x 20..100 px)
// ---------------------------------------------------------------------------

export type WidgetWeatherCondition =
  | "CLEAR"
  | "PARTLY_CLOUDY"
  | "CLOUDY"
  | "FOG"
  | "DRIZZLE"
  | "RAIN"
  | "SNOW"
  | "STORM";

export interface SolarArcDrawParams {
  /** Normalized progress of morning window end within daylight [0..1]. */
  tMorningEnd: number;
  /** Normalized progress of focus peak end within daylight [0..1]. */
  tPeakEnd: number;
  /** Normalized progress of caffeine cutoff within daylight [0..1]. */
  tCaffeine: number;
  /** Raw solar progress ((now - sunrise) / (sunset - sunrise)); <0 pre-dawn, >1 night. */
  rawSolarT: number;
  /** Cloud cover percentage (0..100). */
  cloudCoverPct: number;
  /** Everyday weather silhouette condition for upper sky glyph. */
  weatherCondition?: WidgetWeatherCondition;
}

/** Render 100x64 px monochrome weather + daylight horizon arc with crisp silhouettes & live sun/moon orb. */
export function renderSolarArcPngBase64(params: SolarArcDrawParams): string {
  const w = 100;
  const h = 64;
  const canvas = new GrayCanvas(w, h);

  const horizonY = 47;
  const leftX = 11;
  const rightX = 89;
  const spanX = rightX - leftX;
  const arcH = 34;

  const pt = (t: number): { x: number; y: number } => {
    const c = Math.max(0, Math.min(1, t));
    return {
      x: leftX + c * spanX,
      y: horizonY - Math.sin(c * Math.PI) * arcH,
    };
  };

  const cond: WidgetWeatherCondition =
    params.weatherCondition ??
    (params.cloudCoverPct >= 75 ? "CLOUDY" : params.cloudCoverPct >= 40 ? "PARTLY_CLOUDY" : "CLEAR");
  const isDay = params.rawSolarT >= 0 && params.rawSolarT <= 1;

  // Crisp monochrome weather silhouette in upper-left sky (x=6..36, y=3..28)
  const drawCloud = (cx: number, cy: number, lum: number) => {
    canvas.fillCircle(cx - 5.5, cy + 1.5, 3.6, lum);
    canvas.fillCircle(cx, cy - 0.5, 4.8, lum);
    canvas.fillCircle(cx + 5.8, cy + 1.4, 3.4, lum);
    canvas.fillRect(cx - 5.5, cy + 1.2, 11.5, 3.8, lum);
  };

  if (cond === "STORM") {
    drawCloud(19, 10, 210);
    // Crisp lightning bolt under cloud
    canvas.drawSegment(20, 15, 16.5, 20.5, 1.8, 255);
    canvas.drawSegment(16.5, 20.5, 21.5, 20.5, 1.6, 255);
    canvas.drawSegment(21.5, 20.5, 17.5, 26.5, 1.8, 255);
  } else if (cond === "RAIN" || cond === "DRIZZLE") {
    drawCloud(19, 10, 196);
    const dropLum = cond === "RAIN" ? 255 : 196;
    canvas.drawSegment(14, 17, 12.2, 22, 1.5, dropLum);
    canvas.drawSegment(19.5, 17, 17.7, 22.5, 1.5, dropLum);
    if (cond === "RAIN") {
      canvas.drawSegment(25, 17, 23.2, 22, 1.5, dropLum);
    }
  } else if (cond === "SNOW") {
    drawCloud(19, 10, 196);
    canvas.fillCircle(14, 19, 1.6, 255);
    canvas.fillCircle(19.5, 21.5, 1.6, 255);
    canvas.fillCircle(25, 19, 1.6, 255);
  } else if (cond === "FOG") {
    canvas.drawSegment(9, 9, 27, 9, 1.6, 172);
    canvas.drawSegment(12, 14, 30, 14, 1.6, 148);
    canvas.drawSegment(8, 19, 24, 19, 1.6, 128);
  } else if (cond === "CLOUDY") {
    drawCloud(19, 11, 184);
  } else if (cond === "PARTLY_CLOUDY") {
    if (isDay) {
      canvas.fillCircle(13, 9, 3.2, 240);
    }
    drawCloud(21, 12, 168);
  } else if (isDay) {
    // CLEAR daytime: crisp mini sun badge with 4 cardinal rays
    canvas.fillCircle(16, 11, 3.2, 248);
    canvas.drawSegment(16, 4.5, 16, 6.2, 1.2, 196);
    canvas.drawSegment(16, 15.8, 16, 17.5, 1.2, 196);
    canvas.drawSegment(9.5, 11, 11.2, 11, 1.2, 196);
    canvas.drawSegment(20.8, 11, 22.5, 11, 1.2, 196);
  }

  // Horizon dashed baseline
  canvas.drawDashedHorizontal(5, w - 6, horizonY, 3, 3, 128);

  // Full daylight trajectory (dim arc)
  const segs = 36;
  for (let i = 0; i < segs; i++) {
    const a = pt(i / segs);
    const b = pt((i + 1) / segs);
    canvas.drawSegment(a.x, a.y, b.x, b.y, 1.4, 118);
  }

  // Elapsed daylight segment highlight during daytime
  if (isDay && params.rawSolarT > 0.03) {
    const litSegs = Math.max(4, Math.round(params.rawSolarT * 28));
    for (let i = 0; i < litSegs; i++) {
      const a = pt((params.rawSolarT * i) / litSegs);
      const b = pt((params.rawSolarT * (i + 1)) / litSegs);
      canvas.drawSegment(a.x, a.y, b.x, b.y, 2.6, 208);
    }
  }

  // Sunrise & sunset endpoint pips on horizon
  canvas.fillCircle(leftX, horizonY, 2.2, 196);
  canvas.fillCircle(rightX, horizonY, 2.2, 196);

  // Live Sun Orb (daytime) or Crescent Moon (pre-dawn LEFT / post-sunset RIGHT)
  if (isDay) {
    const sun = pt(params.rawSolarT);
    canvas.fillCircle(sun.x, sun.y, 7.2, 108);
    canvas.fillCircle(sun.x, sun.y, 5.0, 184);
    canvas.fillCircle(sun.x, sun.y, 3.1, 255);
  } else {
    const moonX = params.rawSolarT < 0 ? 28 : 72;
    const moonY = 55;
    canvas.fillCircle(moonX, moonY, 5.0, 236);
    canvas.eraseCircle(moonX + 2.4, moonY - 1.2, 4.1);
    // Subtle star points in upper right night sky
    canvas.fillCircle(78, 12, 1.2, 168);
    canvas.fillCircle(86, 18, 1.0, 140);
  }

  return canvas.toPngBase64();
}

export type BaroTrendStatus = "DROP_ALERT" | "WATCH" | "RISING" | "STABLE" | "UNAVAILABLE";

export interface BaroSparkDrawParams {
  /** Ordered 12h pressure readings in hPa (oldest -> current). */
  history12h: number[];
  /** Barometric trend classification. */
  status: BaroTrendStatus;
}

/** Render 100x44 px monochrome 12h barometric sparkline with baseline, live dot & drop indicator. */
export function renderBaroSparkPngBase64(params: BaroSparkDrawParams): string {
  const w = 100;
  const h = 44;
  const canvas = new GrayCanvas(w, h);

  const plotX = 6;
  const plotRight = 82;
  const plotW = plotRight - plotX;
  const plotTop = 7;
  const plotBottom = 36;
  const plotH = plotBottom - plotTop;

  // Midpoint dashed reference baseline
  const midY = Math.round((plotTop + plotBottom) / 2);
  canvas.drawDashedHorizontal(plotX, plotRight, midY, 3, 3, 96);

  // Crisp left axis end ticks
  canvas.drawSegment(3, plotTop, 6, plotTop, 1.2, 112);
  canvas.drawSegment(3, plotBottom, 6, plotBottom, 1.2, 112);

  const vals = params.history12h.filter((v) => Number.isFinite(v));
  const series = vals.length >= 2 ? vals : [1013.0, 1013.0];

  let min = Infinity;
  let max = -Infinity;
  for (const v of series) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = Math.max(4.0, max - min);
  const padMin = min - (span - (max - min)) / 2;

  const pts = series.map((v, idx) => {
    const norm = Math.max(0, Math.min(1, (v - padMin) / span));
    const x = plotX + (plotW * idx) / Math.max(1, series.length - 1);
    const y = plotBottom - norm * plotH;
    return { x, y };
  });

  const isAlert = params.status === "DROP_ALERT";
  const isWatch = params.status === "WATCH";
  const lineLum = isAlert || isWatch ? 255 : 228;

  // Sparkline polyline
  for (let i = 0; i < pts.length - 1; i++) {
    canvas.drawSegment(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, 2.0, lineLum);
  }

  // Current value live dot at rightmost sample
  const last = pts[pts.length - 1];
  canvas.fillCircle(last.x, last.y, 4.4, 132);
  canvas.fillCircle(last.x, last.y, 2.4, 255);

  // Right-margin trend / sharp-drop indicator (x = 89..97)
  const cx = 92;
  if (isAlert) {
    // High-contrast vertical bar + double down chevron
    canvas.fillRect(1, 5, 2, h - 10, 255);
    canvas.drawSegment(cx, 10, cx, 31, 2.0, 255);
    canvas.drawSegment(cx - 4, 24, cx, 28.5, 1.8, 255);
    canvas.drawSegment(cx + 4, 24, cx, 28.5, 1.8, 255);
    canvas.drawSegment(cx - 4, 29, cx, 33.5, 1.8, 255);
    canvas.drawSegment(cx + 4, 29, cx, 33.5, 1.8, 255);
  } else if (isWatch) {
    // Downward chevron arrow
    canvas.drawSegment(cx, 12, cx, 30, 1.8, 240);
    canvas.drawSegment(cx - 4, 26, cx, 30.5, 1.8, 240);
    canvas.drawSegment(cx + 4, 26, cx, 30.5, 1.8, 240);
  } else if (params.status === "RISING") {
    // Upward chevron arrow
    canvas.drawSegment(cx, 14, cx, 32, 1.6, 212);
    canvas.drawSegment(cx - 4, 18, cx, 13.5, 1.6, 212);
    canvas.drawSegment(cx + 4, 18, cx, 13.5, 1.6, 212);
  } else {
    // Steady horizontal dash
    canvas.drawSegment(cx - 4, midY, cx + 4, midY, 1.6, 168);
  }

  return canvas.toPngBase64();
}

/** Render 20x100 px subtle centered vertical dotted divider for Expanded left/right pane separation. */
export function renderRuleVPngBase64(): string {
  const w = 20;
  const h = 100;
  const canvas = new GrayCanvas(w, h);
  for (let y = 4; y <= 95; y += 6) {
    canvas.fillRect(9, y, 2, 2, 128);
  }
  return canvas.toPngBase64();
}
