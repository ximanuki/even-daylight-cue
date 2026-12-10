/*
 * pixelarticons — 24x24 integer 2px pixel-grid SVG icon set (fill-only, zero strokes)
 * Official icons sourced from halfmage/pixelarticons (MIT License)
 * https://github.com/halfmage/pixelarticons
 * App-specific companion icons crafted to match the exact 24x24 2px pixel grid.
 */

export type PixelIconName =
  | "sun"
  | "moon"
  | "check"
  | "zap"
  | "sliders"
  | "sparkles"
  | "external"
  | "close"
  | "themeAuto"
  | "baroChart"
  | "focusClock"
  | "breatheWind"
  | "checklist"
  | "waterDrop"
  | "coffeeCup"
  | "refresh"
  | "gpsPin"
  | "chevronRight"
  | "chevronDown"
  | "arrowUp"
  | "arrowDown"
  | "tapDot"
  | "holdRing"
  | "doubleTap"
  | "glassesCard";

export interface PixelIconDef {
  readonly defaultSize: number;
  readonly paths: readonly string[];
  readonly extraClass?: string;
}

export const PIXEL_ICONS: Readonly<Record<PixelIconName, PixelIconDef>> = {
  // Official halfmage/pixelarticons (MIT)
  sun: {
    defaultSize: 14,
    paths: [
      "M13 22h-2v-3h2v3Zm-6-3H5v-2h2v2Zm12 0h-2v-2h2v2Zm-4-2H9v-2h6v2Zm-6-2H7V9h2v6Zm8 0h-2V9h2v6ZM5 13H2v-2h3v2Zm17 0h-3v-2h3v2Zm-7-4H9V7h6v2ZM7 7H5V5h2v2Zm12 0h-2V5h2v2Zm-6-2h-2V2h2v3Z",
    ],
  },
  moon: {
    defaultSize: 14,
    paths: [
      "M18 22H8v-2h10v2ZM8 20H6v-2h2v2Zm12 0h-2v-2h2v2ZM6 18H4v-2h2v2Zm16 0h-2v-4h-2v-2h2v-2h2v8ZM4 16H2V6h2v10Zm14 0h-6v-2h6v2Zm-6-2h-2v-2h2v2Zm-2-2H8V6h2v6ZM6 6H4V4h2v2Zm8-2h-2v2h-2V4H6V2h8v2Z",
    ],
  },
  check: {
    defaultSize: 16,
    paths: [
      "M10 18H8v-2h2v2Zm-2-2H6v-2h2v2Zm4-2v2h-2v-2h2Zm-6 0H4v-2h2v2Zm8 0h-2v-2h2v2Zm2-2h-2v-2h2v2Zm2-2h-2V8h2v2Zm2-2h-2V6h2v2Z",
    ],
  },
  zap: {
    defaultSize: 14,
    paths: [
      "M4 13h8v6h2v2h-2v2h-2v-8H2v-4h2v2Zm12 6h-2v-2h2v2Zm2-2h-2v-2h2v2Zm2-2h-2v-2h2v2Zm-6-6h8v4h-2v-2h-8V5h-2V3h2V1h2v8Zm-8 2H4V9h2v2Zm2-2H6V7h2v2Zm2-2H8V5h2v2Z",
    ],
  },
  sliders: {
    defaultSize: 14,
    paths: [
      "M3 7h4v2H3V7zm6 0h12v2H9V7zm8 4h4v2h-4v-2zM3 11h12v2H3v-2zm6 4h12v2H9v-2zm-6 0h4v2H3v-2z",
    ],
  },
  sparkles: {
    defaultSize: 14,
    paths: [
      "M11 1h2v4h-2zm0 22h2v-4h-2zM9 5h2v4H9zm0 14h2v-4H9zm4-14h2v4h-2zm0 14h2v-4h-2zM5 9h4v2H5zm14 0h-4v2h4zM1 11h4v2H1zm22 0h-4v2h4zM5 13h4v2H5zm14 0h-4v2h4zm0-12h2v6h-2z",
      "M17 3h6v2h-6zM3 17h2v2H3zm-2 2h2v2H1zm2 2h2v2H3zm2-2h2v2H5z",
    ],
  },
  external: {
    defaultSize: 12,
    extraClass: "px-ext-ic",
    paths: [
      "M11 5H5v2h6V5ZM5 7H3v12h2V7Zm12 12H5v2h12v-2Zm2-6h-2v6h2v-6Zm-8 0H9v2h2v-2Zm2-2h-2v2h2v-2Zm2-2h-2v2h2V9Zm2-2h-2v2h2V7Zm2-2h-2v2h2V5Zm2-2h-2v8h2V3Z",
      "M21 3h-8v2h8V3Z",
    ],
  },
  close: {
    defaultSize: 14,
    paths: [
      "M7 19H5V17H7V19ZM19 19H17V17H19V19ZM9 15V17H7V15H9ZM17 17H15V15H17V17ZM11 15H9V13H11V15ZM15 15H13V13H15V15ZM13 13H11V11H13V13ZM11 11H9V9H11V11ZM15 11H13V9H15V11ZM9 9H7V7H9V9ZM17 9H15V7H17V9ZM7 7H5V5H7V7ZM19 7H17V5H19V7Z",
    ],
  },

  // App-specific 24x24 2px integer pixel-grid icons (fill-only, crispEdges)
  themeAuto: {
    defaultSize: 16,
    paths: [
      "M8 2h8v2H8zm0 18h8v2H8zM2 8h2v8H2zm18 0h2v8h-2zM6 4h2v2H6zM4 6h2v2H4zm12-2h2v2h-2zm2 2h2v2h-2zM4 16h2v2H4zm2 2h2v2H6zm12-2h2v2h-2zm-2 2h2v2h-2z",
      "M12 4h4v2h2v2h2v8h-2v2h-2v2h-4V4z",
    ],
  },
  baroChart: {
    defaultSize: 15,
    paths: [
      "M2 18h20v2H2z",
      "M2 14h2v2H2zm2-2h2v2H4zm2-2h2v2H6zm2-2h2v2H8zm2 2h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2zm2-2h2v2h-2zm2-2h2v2h-2zm2-2h2v2h-2z",
    ],
  },
  focusClock: {
    defaultSize: 14,
    paths: [
      "M8 2h8v2H8zm0 18h8v2H8zM2 8h2v8H2zm18 0h2v8h-2zM6 4h2v2H6zM4 6h2v2H4zm12-2h2v2h-2zm2 2h2v2h-2zM4 16h2v2H4zm2 2h2v2H6zm12-2h2v2h-2zm-2 2h2v2h-2z",
      "M11 6h2v7h-2zm2 5h4v2h-4z",
    ],
  },
  breatheWind: {
    defaultSize: 14,
    paths: [
      "M2 7h12v2H2zm12-2h2v2h-2zm-2-2h2v2h-2z",
      "M2 12h18v2H2zm18-2h2v2h-2zm-2-2h2v2h-2z",
      "M4 17h12v2H4zm12 2h2v2h-2zm-2 2h2v2h-2z",
    ],
  },
  checklist: {
    defaultSize: 14,
    paths: [
      "M2 6h2v2H2zm2 2h2v2H4zm2-2h2v2H6zm2-2h2v2H8zm4 2h10v2H12z",
      "M4 12h2v2H4zm8 0h10v2H12z",
      "M4 18h2v2H4zm8 0h10v2H12z",
    ],
  },
  waterDrop: {
    defaultSize: 14,
    paths: [
      "M11 2h2v2h-2zM9 4h2v4H9zm4 0h2v4h-2zM7 8h2v4H7zm8 0h2v4h-2zM5 12h2v6H5zm12 0h2v6h-2zM7 18h2v2H7zm8 0h2v2h-2zM9 20h6v2H9z",
      "M9 14h2v2H9zm2 2h2v2h-2z",
    ],
  },
  coffeeCup: {
    defaultSize: 14,
    paths: [
      "M7 2h2v4H7zm4 0h2v4h-2z",
      "M3 8h14v2H3zm0 2h2v8H3zm12 0h2v8h-2zM5 18h10v2H5z",
      "M17 10h4v2h-4zm2 2h2v2h-2zm-2 2h4v2h-4z",
    ],
  },
  refresh: {
    defaultSize: 16,
    paths: [
      "M8 4h8v2H8zM6 6h2v2H6zM4 8h2v8H4zm2 8h2v2H6zm2 2h8v2H8zm8-2h2v2h-2zm2-2h2v2h-2z",
      "M16 6h2v2h-2zm2-4h2v6h-2zm-4 6h6v2h-6z",
    ],
  },
  gpsPin: {
    defaultSize: 15,
    paths: [
      "M11 2h2v3h-2zm0 17h2v3h-2zM2 11h3v2H2zm17 0h3v2h-3z",
      "M9 5h6v2H9zm0 12h6v2H9zM5 9h2v6H5zm12 0h2v6h-2zM7 7h2v2H7zm8 0h2v2h-2zM7 15h2v2H7zm8 0h2v2h-2z",
      "M11 11h2v2h-2z",
    ],
  },
  chevronRight: {
    defaultSize: 16,
    extraClass: "chevron-icon",
    paths: [
      "M8 4h2v4H8zm0 12h2v4H8zm2-10h2v4h-2zm0 8h2v4h-2zm2-6h2v8h-2zm2 2h2v4h-2z",
    ],
  },
  chevronDown: {
    defaultSize: 16,
    extraClass: "select-caret",
    paths: [
      "M4 8h4v2H4zm12 0h4v2h-4zM6 10h4v2H6zm8 0h4v2h-4zM8 12h8v2H8zm2 2h4v2h-4z",
    ],
  },
  arrowUp: {
    defaultSize: 15,
    paths: [
      "M11 4h2v16h-2zM9 6h2v2H9zm4 0h2v2h-2zM7 8h2v2H7zm8 0h2v2h-2zM5 10h2v2H5zm12 0h2v2h-2z",
    ],
  },
  arrowDown: {
    defaultSize: 15,
    paths: [
      "M11 4h2v16h-2zM9 16h2v2H9zm4 0h2v2h-2zM7 14h2v2H7zm8 0h2v2h-2zM5 12h2v2H5zm12 0h2v2h-2z",
    ],
  },
  tapDot: {
    defaultSize: 15,
    paths: ["M10 8h4v2h-4zm-2 2h8v4H8zm2 4h4v2h-4z"],
  },
  holdRing: {
    defaultSize: 15,
    paths: [
      "M8 4h8v2H8zm0 14h8v2H8zM4 8h2v8H4zm14 0h2v8h-2zM6 6h2v2H6zm10 0h2v2h-2zM6 16h2v2H6zm10 0h2v2h-2z",
      "M10 10h4v4h-4z",
    ],
  },
  doubleTap: {
    defaultSize: 15,
    paths: [
      "M5 9h4v2H5zm-1 2h6v2H4zm1 2h4v2H5z",
      "M15 9h4v2h-4zm-1 2h6v2h-6zm1 2h4v2h-4z",
    ],
  },
  glassesCard: {
    defaultSize: 15,
    paths: [
      "M2 8h8v2H2zm0 6h8v2H2zm0-4h2v4H2zm6 0h2v4H8z",
      "M10 10h4v2h-4z",
      "M14 8h8v2h-8zm0 6h8v2h-8zm0-4h2v4h-2zm6 0h2v4h-2z",
    ],
  },
};

export interface PxIconOptions {
  size?: number;
  extraClass?: string;
}

export function pxIcon(name: PixelIconName, opts?: PxIconOptions): string {
  const def = PIXEL_ICONS[name];
  const size = opts?.size ?? def.defaultSize;
  const classes = ["px-icon", def.extraClass, opts?.extraClass]
    .filter((c): c is string => Boolean(c && c.trim()))
    .join(" ");
  const pathTags = def.paths.map((d) => `<path d="${d}"/>`).join("");
  return `<svg class="${classes}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${pathTags}</svg>`;
}
