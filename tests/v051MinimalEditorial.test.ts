import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { PIXEL_ICONS, pxIcon, type PixelIconName } from "../src/pixelIcons";

const ROOT = path.resolve(import.meta.dirname, "..");
const EMOJI_RE = /[\uD800-\uDFFF\u2600-\u27BF]/;
const FORBIDDEN_KANJI_PAGE = "\u9801";

const REQUIRED_PIXEL_ICONS: readonly PixelIconName[] = [
  // Official halfmage/pixelarticons (MIT)
  "sun",
  "moon",
  "check",
  "zap",
  "sliders",
  "sparkles",
  "external",
  "close",
  // App-specific 24x24 integer pixel-grid icons
  "themeAuto",
  "baroChart",
  "focusClock",
  "breatheWind",
  "checklist",
  "waterDrop",
  "coffeeCup",
  "refresh",
  "gpsPin",
  "chevronRight",
  "chevronDown",
  "arrowUp",
  "arrowDown",
  "tapDot",
  "holdRing",
  "doubleTap",
  "glassesCard",
];

describe("v0.5.1 minimal-editorial, pixelarticons 24x24 SVG & Paper Mono Gates", () => {
  it("bundles PaperMono[wght].woff2 and OFL.txt in public/fonts (and dist/fonts after build) without any commercial font binaries", () => {
    const pubFont = path.join(ROOT, "public/fonts/PaperMono[wght].woff2");
    const pubOfl = path.join(ROOT, "public/fonts/OFL.txt");
    expect(fs.existsSync(pubFont)).toBe(true);
    expect(fs.existsSync(pubOfl)).toBe(true);
    expect(fs.statSync(pubFont).size).toBeGreaterThan(40_000);
    expect(fs.statSync(pubFont).size).toBeLessThan(70_000);

    const oflText = fs.readFileSync(pubOfl, "utf8");
    expect(oflText).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(oflText).toContain("Paper-Mono.Git Project Authors");

    // Verify no commercial font files are bundled anywhere in public/fonts
    const pubFiles = fs.readdirSync(path.join(ROOT, "public/fonts"));
    expect(pubFiles.sort()).toEqual(["OFL.txt", "PaperMono[wght].woff2"]);

    // Verify dist/fonts output when dist exists
    const distDir = path.join(ROOT, "dist");
    if (fs.existsSync(distDir)) {
      expect(fs.existsSync(path.join(distDir, "fonts/PaperMono[wght].woff2"))).toBe(true);
      expect(fs.existsSync(path.join(distDir, "fonts/OFL.txt"))).toBe(true);
    }
  });

  it("preserves SIL OFL 1.1 & MIT pixelarticons /*! comments, local-only AXIS/Suisse @font-face, and Paper Mono wiring in src/styles.css", () => {
    const css = fs.readFileSync(path.join(ROOT, "src/styles.css"), "utf8");

    // Protected /*! license comment block (survives minification)
    const licenseBlockMatch = /^\/\*![\s\S]*?\*\//.exec(css.trimStart());
    expect(licenseBlockMatch).not.toBeNull();
    const licenseBlock = licenseBlockMatch?.[0] ?? "";
    expect(licenseBlock).toContain("Paper Mono");
    expect(licenseBlock).toContain("SIL Open Font License");
    expect(licenseBlock).toContain("The Paper-Mono.Git Project Authors");
    expect(licenseBlock).toContain("fonts/OFL.txt");
    expect(licenseBlock).toContain("pixelarticons");
    expect(licenseBlock).toContain("MIT License");
    expect(licenseBlock).toContain("halfmage/pixelarticons");
    expect(licenseBlock).not.toContain("https://github.com");

    // Extract all @font-face blocks
    const fontFaces = [...css.matchAll(/@font-face\s*\{[\s\S]*?\}/g)].map((m) => m[0]);
    const axisFaces = fontFaces.filter((f) => f.includes('"AXIS Std Local"'));
    const suisseFaces = fontFaces.filter((f) => f.includes('"Suisse Int\'l Local"'));
    const paperFaces = fontFaces.filter((f) => f.includes('"Paper Mono"'));

    expect(axisFaces).toHaveLength(4);
    expect(suisseFaces).toHaveLength(4);
    expect(paperFaces).toHaveLength(1);

    // Commercial local faces MUST ONLY use src: local(...) — never url(...) or data:
    for (const face of [...axisFaces, ...suisseFaces]) {
      expect(face).toContain("local(");
      expect(face).not.toContain("url(");
      expect(face).not.toContain("data:");
      expect(face).not.toContain("http");
    }

    // Paper Mono loads locally bundled WOFF2 variable font
    expect(paperFaces[0]).toContain("font-weight: 100 900");
    expect(paperFaces[0]).toContain("font-display: swap");
    expect(paperFaces[0]).toContain("PaperMono[wght].woff2");
    expect(paperFaces[0]).not.toContain("http");

    // Typography tokens & feature settings
    expect(css).toContain('"Suisse Int\'l Local"');
    expect(css).toContain('"AXIS Std Local"');
    expect(css).toContain('--font-mono: "Paper Mono"');
    expect(css).toContain('font-feature-settings: "palt" 1, "kern" 1');
  });

  it("enforces 24x24 crispEdges fill-only pixelarticons SVGs across src/pixelIcons.ts, src/main.ts, index.html, and src/styles.css", () => {
    const pixelSrc = fs.readFileSync(path.join(ROOT, "src/pixelIcons.ts"), "utf8");
    expect(pixelSrc).toContain("MIT License");
    expect(pixelSrc).toContain("halfmage/pixelarticons");
    expect(pixelSrc).not.toContain("https://github.com");

    for (const name of REQUIRED_PIXEL_ICONS) {
      expect(PIXEL_ICONS[name], `Missing pixel icon: ${name}`).toBeDefined();
      const svg = pxIcon(name);
      expect(svg, `${name} missing viewBox 0 0 24 24`).toContain('viewBox="0 0 24 24"');
      expect(svg, `${name} missing fill="currentColor"`).toContain('fill="currentColor"');
      expect(svg, `${name} missing shape-rendering="crispEdges"`).toContain(
        'shape-rendering="crispEdges"'
      );
      expect(svg, `${name} must not contain stroke=`).not.toContain("stroke=");
      expect(svg, `${name} must contain at least one path`).toContain("<path d=");
    }

    // Zero legacy stroke-based UI icons remaining in main.ts, index.html, or styles.css
    const mainSrc = fs.readFileSync(path.join(ROOT, "src/main.ts"), "utf8");
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const css = fs.readFileSync(path.join(ROOT, "src/styles.css"), "utf8");

    expect(mainSrc).not.toContain('stroke="currentColor"');
    expect(mainSrc).not.toContain("stroke-width=");
    expect(mainSrc).toContain('from "./pixelIcons"');

    expect(html).not.toContain('stroke="currentColor"');
    expect(html).not.toContain("stroke-width=");
    const htmlSvgs = [...html.matchAll(/<svg\b[^>]*>/g)].map((m) => m[0]);
    expect(htmlSvgs.length).toBeGreaterThanOrEqual(6);
    for (const tag of htmlSvgs) {
      expect(tag).toContain('viewBox="0 0 24 24"');
      expect(tag).toContain('fill="currentColor"');
      expect(tag).toContain('shape-rendering="crispEdges"');
    }

    // All 4 <select> controls use custom .select-wrap + 24x24 pixelarticons .select-caret (zero native arrow / zero stroke)
    const selectCount = [...html.matchAll(/<select\b/g)].length;
    const selectCaretCount = [...html.matchAll(/class="px-icon select-caret"/g)].length;
    expect(selectCount).toBe(4);
    expect(selectCaretCount).toBe(4);
    expect(css).toContain("appearance: none");
    expect(css).not.toContain("stroke='%23");
    expect(PIXEL_ICONS.check.defaultSize).toBe(16);
    expect(PIXEL_ICONS.chevronRight.defaultSize).toBe(16);
    expect(PIXEL_ICONS.chevronDown.defaultSize).toBe(16);
  });

  it("eliminates minimal-editorial cliches in src/styles.css (thick/inline left borders, uppercase headings, gradient text, horizontal city clipping)", () => {
    const css = fs.readFileSync(path.join(ROOT, "src/styles.css"), "utf8");
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    expect(css).not.toMatch(/border-left:\s*[1-8]px\b/i);
    expect(css).not.toMatch(/border-left-width:\s*[1-8]px\b/i);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);
    expect(css).not.toMatch(/background-clip:\s*text/i);
    expect(css).not.toMatch(/-webkit-background-clip:\s*text/i);

    // Fix 1: footer wrapping hygiene (ext-tail + nowrap-phrase + footer-note)
    expect(css).toContain(".ext-tail");
    expect(css).toContain(".nowrap-phrase");
    expect(css).toContain(".footer-note");
    expect(css).toContain("line-break: strict");
    expect(css).toContain("text-wrap: pretty");
    expect(html).toContain('id="attributionFooter" class="footer-note"');
    expect(html).toContain('id="disclaimerFooter" class="footer-note"');

    // Fix 2: #disclaimerInline sits flat below .inline-actions without border-left
    expect(css).toContain("border-left: none");
    const inlineActionsBlock = /<div class="inline-actions">([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
    expect(inlineActionsBlock).toContain('id="btnOpenBaroDetail"');
    expect(inlineActionsBlock).not.toContain('id="disclaimerInline"');

    // Fix 3: .city-rail wraps all 8 city chips cleanly with zero right-edge clipping
    const cityRailBlock = /\.city-rail\s*\{[\s\S]*?\}/.exec(css)?.[0] ?? "";
    expect(cityRailBlock).toContain("flex-wrap: wrap");
    expect(cityRailBlock).toContain("overflow-x: visible");
    expect(cityRailBlock).not.toContain("overflow-x: auto");
  });

  it("keeps all Western companion status badges in natural Sentence/Title case (zero ALL-CAPS) across en/de/fr/es/it", () => {
    const westernLangs = ["en", "de", "fr", "es", "it"] as const;
    const isAllCapsWord = (s: string) => {
      const letters = s.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "");
      return letters.length >= 3 && letters === letters.toUpperCase();
    };

    for (const lang of westernLangs) {
      const t = getStrings(lang);
      const badges = [
        ...Object.values(t.companionPhase),
        t.companionPhasePreDawn,
        t.companionPhasePostSunset,
        ...Object.values(t.companionPressureStatus),
        ...Object.values(t.companionAqiTier),
        t.companionWearingOff,
        t.companionBreakStatus,
        t.focusModeFocusBadge,
        ...Object.values(t.focusStatusLabel),
        ...Object.values(t.breatheStatusLabel),
      ];
      for (const b of badges) {
        expect(isAllCapsWord(b), `ALL-CAPS companion badge in ${lang}: "${b}"`).toBe(false);
        expect(b, `Emoji in ${lang}: "${b}"`).not.toMatch(EMOJI_RE);
        expect(b, `Forbidden U+9801 in ${lang}: "${b}"`).not.toContain(FORBIDDEN_KANJI_PAGE);
      }
      expect(t.attributionHtml, `Missing nowrap-phrase in ${lang}`).toContain('class="nowrap-phrase"');
    }
    for (const lang of ["ja", "zh", "ko"] as const) {
      expect(getStrings(lang).attributionHtml).toContain('class="nowrap-phrase"');
    }
  });

  it("maintains v0.7.2 manifest consistency and clean 8-language concise telemetry strings with zero U+9801, forbidden terms, or emojis", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const app = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
    const submission = fs.readFileSync(path.join(ROOT, "SUBMISSION.md"), "utf8");

    expect(pkg.version).toBe("0.7.2");
    expect(app.version).toBe("0.7.2");
    expect(html).toContain('<span class="version-tag">v0.7.2</span>');
    expect(readme).toContain("v0.7.2");
    expect(submission).toContain("v0.7.2");

    const forbiddenJa =
      /締切|集中ブロック|夜間リラックス|星座|BRK|FOC|光学呼吸|実行\/\+1|くもり|会議|meeting/i;

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      const samples = [
        t.syncRefreshing,
        t.syncJustNow,
        t.syncMinsAgo(5),
        t.syncOfflineCached(5),
      ];
      for (const s of samples) {
        expect(s.trim().length, `Empty telemetry string in ${lang}`).toBeGreaterThan(0);
        expect(s.length, `Overly long telemetry string in ${lang}: ${s}`).toBeLessThanOrEqual(24);
        expect(s, `Forbidden U+9801 in ${lang}: ${s}`).not.toContain(FORBIDDEN_KANJI_PAGE);
        expect(s, `Emoji in ${lang}: ${s}`).not.toMatch(EMOJI_RE);
        if (lang === "ja") {
          expect(s, `Forbidden JA term in ${s}`).not.toMatch(forbiddenJa);
        }
      }
    }
  });
});
