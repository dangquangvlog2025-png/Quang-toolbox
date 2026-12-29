import {
  clamp,
  clampAlpha,
  clampByte,
  hexToRgb,
  hexToRgba,
  hslToHex,
  hslToRgb,
  normalizeHue,
  rgbToHex,
  rgbToHsl,
  roundTo,
} from './colorConversions';
import type {
  ColorBlindnessType,
  ExtractedColorStat,
  GradientConfig,
  HarmonyScheme,
  PaletteSwatch,
  RgbColor,
  RgbaColor,
  WcagContrastEvaluation,
} from './colorTypes';
import { cryptoRandomInt } from '../browser';

// ============================================================================
// 1. WCAG 2.1 RELATIVE LUMINANCE & CONTRAST EVALUATION
// ============================================================================

function srgbChannelToLinear(channel255: number): number {
  const c = clampByte(channel255) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearChannelToSrgb(lin: number): number {
  const c = clamp(lin, 0, 1);
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  return clampByte(s * 255);
}

/**
 * Exact W3C WCAG 2.1 Relative Luminance definition.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
export function getRelativeLuminance(rgb: RgbColor): number {
  const r = srgbChannelToLinear(rgb.r);
  const g = srgbChannelToLinear(rgb.g);
  const b = srgbChannelToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Composites a semi-transparent foreground color over an opaque background color.
 */
export function alphaCompositeOver(fg: RgbaColor, bg: RgbColor): RgbColor {
  const a = clampAlpha(fg.a);
  if (a >= 1) return { r: fg.r, g: fg.g, b: fg.b };
  return {
    r: clampByte(fg.r * a + bg.r * (1 - a)),
    g: clampByte(fg.g * a + bg.g * (1 - a)),
    b: clampByte(fg.b * a + bg.b * (1 - a)),
  };
}

/**
 * Calculates WCAG 2.1 contrast ratio (1:1 to 21:1) between two colors.
 */
export function getContrastRatio(fg: RgbColor | RgbaColor, bg: RgbColor): number {
  const effectiveFg = 'a' in fg ? alphaCompositeOver(fg, bg) : fg;
  const l1 = getRelativeLuminance(effectiveFg);
  const l2 = getRelativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return roundTo((lighter + 0.05) / (darker + 0.05), 2);
}

export function evaluateWcagContrast(fg: RgbColor | RgbaColor, bg: RgbColor): WcagContrastEvaluation {
  const effectiveFg = 'a' in fg ? alphaCompositeOver(fg, bg) : fg;
  const fgLum = getRelativeLuminance(effectiveFg);
  const bgLum = getRelativeLuminance(bg);
  const lighter = Math.max(fgLum, bgLum);
  const darker = Math.min(fgLum, bgLum);
  const ratio = roundTo((lighter + 0.05) / (darker + 0.05), 2);

  const aaNormal = ratio >= 4.5;
  const aaLarge = ratio >= 3.0;
  const aaUi = ratio >= 3.0;
  const aaaNormal = ratio >= 7.0;
  const aaaLarge = ratio >= 4.5;

  const grade: WcagContrastEvaluation['grade'] = aaaNormal
    ? 'AAA'
    : aaNormal
    ? 'AA'
    : aaLarge
    ? 'AA Large'
    : 'Fail';

  return {
    ratio,
    ratioLabel: `${ratio.toFixed(2)}:1`,
    foregroundLuminance: roundTo(fgLum, 4),
    backgroundLuminance: roundTo(bgLum, 4),
    aaNormal,
    aaLarge,
    aaUi,
    aaaNormal,
    aaaLarge,
    grade,
  };
}

/**
 * Suggests closest accessible text color (adjusted lightness) if current fg fails target ratio.
 */
export function suggestAccessibleForeground(fg: RgbColor, bg: RgbColor, targetRatio = 4.5): string {
  const hsl = rgbToHsl(fg.r, fg.g, fg.b);
  const bgLum = getRelativeLuminance(bg);
  const goDarker = bgLum > 0.35;
  let bestHex = rgbToHex(fg.r, fg.g, fg.b);
  for (let step = 0; step <= 100; step++) {
    const candidateL = goDarker ? Math.max(0, hsl.l - step) : Math.min(100, hsl.l + step);
    const candidateRgb = hslToRgb(hsl.h, hsl.s, candidateL);
    if (getContrastRatio(candidateRgb, bg) >= targetRatio) {
      bestHex = rgbToHex(candidateRgb.r, candidateRgb.g, candidateRgb.b);
      return bestHex;
    }
  }
  return goDarker ? '#000000' : '#FFFFFF';
}

// ============================================================================
// 2. COLOR BLINDNESS SIMULATION (Viénot 1999 / Brettel Linear sRGB Transforms)
// ============================================================================

const CVD_MATRICES: Record<Exclude<ColorBlindnessType, 'normal'>, readonly [readonly number[], readonly number[], readonly number[]]> = {
  // Protanopia (missing L-cones, red-blind) in linear sRGB
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  // Deuteranopia (missing M-cones, green-blind) in linear sRGB
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.011820, 0.042940, 0.968881],
  ],
  // Tritanopia (missing S-cones, blue-yellow blind) in linear sRGB
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.303900],
  ],
  // Achromatopsia (complete cone monochromacy — Rec.709 luminance)
  achromatopsia: [
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
  ],
};

export function simulateColorBlindness(rgb: RgbColor, type: ColorBlindnessType): RgbColor {
  if (type === 'normal') return { r: clampByte(rgb.r), g: clampByte(rgb.g), b: clampByte(rgb.b) };
  const mat = CVD_MATRICES[type];
  const lr = srgbChannelToLinear(rgb.r);
  const lg = srgbChannelToLinear(rgb.g);
  const lb = srgbChannelToLinear(rgb.b);

  const nr = mat[0][0] * lr + mat[0][1] * lg + mat[0][2] * lb;
  const ng = mat[1][0] * lr + mat[1][1] * lg + mat[1][2] * lb;
  const nb = mat[2][0] * lr + mat[2][1] * lg + mat[2][2] * lb;

  return {
    r: linearChannelToSrgb(nr),
    g: linearChannelToSrgb(ng),
    b: linearChannelToSrgb(nb),
  };
}

export function simulatePixelsColorBlindness(
  srcData: Uint8ClampedArray,
  dstData: Uint8ClampedArray,
  type: ColorBlindnessType
): void {
  if (type === 'normal') {
    dstData.set(srcData);
    return;
  }
  const mat = CVD_MATRICES[type];
  for (let i = 0; i < srcData.length; i += 4) {
    const lr = srgbChannelToLinear(srcData[i]);
    const lg = srgbChannelToLinear(srcData[i + 1]);
    const lb = srgbChannelToLinear(srcData[i + 2]);
    dstData[i] = linearChannelToSrgb(mat[0][0] * lr + mat[0][1] * lg + mat[0][2] * lb);
    dstData[i + 1] = linearChannelToSrgb(mat[1][0] * lr + mat[1][1] * lg + mat[1][2] * lb);
    dstData[i + 2] = linearChannelToSrgb(mat[2][0] * lr + mat[2][1] * lg + mat[2][2] * lb);
    dstData[i + 3] = srcData[i + 3];
  }
}

// ============================================================================
// 3. COLOR HARMONY, PALETTES, SHADES & TINTS
// ============================================================================

function swatchFromHsl(h: number, s: number, l: number, role?: string): PaletteSwatch {
  const nh = normalizeHue(h);
  const ns = Math.round(clamp(s, 0, 100));
  const nl = Math.round(clamp(l, 0, 100));
  const rgb = hslToRgb(nh, ns, nl);
  return {
    hex: rgbToHex(rgb.r, rgb.g, rgb.b),
    rgb,
    hsl: { h: nh, s: ns, l: nl },
    role,
  };
}

export function generateHarmonyColors(
  baseHex: string,
  scheme: HarmonyScheme,
  options: { analogousInterval?: number } = {}
): PaletteSwatch[] {
  const rgb = hexToRgb(baseHex) || { r: 30, g: 58, b: 138 };
  const base = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const step = clamp(options.analogousInterval ?? 30, 5, 60);

  switch (scheme) {
    case 'complementary':
      return [
        swatchFromHsl(base.h, base.s, base.l, 'Base'),
        swatchFromHsl(base.h + 180, base.s, base.l, 'Complement (180°)'),
      ];
    case 'split-complementary':
      return [
        swatchFromHsl(base.h, base.s, base.l, 'Base'),
        swatchFromHsl(base.h + 150, base.s, base.l, 'Split +150°'),
        swatchFromHsl(base.h + 210, base.s, base.l, 'Split +210°'),
      ];
    case 'analogous':
      return [
        swatchFromHsl(base.h - step * 2, base.s, base.l, `-${step * 2}°`),
        swatchFromHsl(base.h - step, base.s, base.l, `-${step}°`),
        swatchFromHsl(base.h, base.s, base.l, 'Base (0°)'),
        swatchFromHsl(base.h + step, base.s, base.l, `+${step}°`),
        swatchFromHsl(base.h + step * 2, base.s, base.l, `+${step * 2}°`),
      ];
    case 'triadic':
      return [
        swatchFromHsl(base.h, base.s, base.l, 'Base (0°)'),
        swatchFromHsl(base.h + 120, base.s, base.l, 'Triad (+120°)'),
        swatchFromHsl(base.h + 240, base.s, base.l, 'Triad (+240°)'),
      ];
    case 'tetradic':
      return [
        swatchFromHsl(base.h, base.s, base.l, 'Base (0°)'),
        swatchFromHsl(base.h + 90, base.s, base.l, 'Square (+90°)'),
        swatchFromHsl(base.h + 180, base.s, base.l, 'Complement (+180°)'),
        swatchFromHsl(base.h + 270, base.s, base.l, 'Square (+270°)'),
      ];
    case 'monochromatic':
      return [
        swatchFromHsl(base.h, base.s, Math.min(92, base.l + 28), 'Lightest'),
        swatchFromHsl(base.h, base.s, Math.min(80, base.l + 14), 'Light'),
        swatchFromHsl(base.h, base.s, base.l, 'Base'),
        swatchFromHsl(base.h, base.s, Math.max(20, base.l - 14), 'Dark'),
        swatchFromHsl(base.h, base.s, Math.max(10, base.l - 28), 'Darkest'),
      ];
  }
}

export function generatePalette(
  baseHex: string,
  scheme: 'complementary' | 'analogous' | 'triadic' | 'monochromatic',
  count: 3 | 4 | 5 | 6 | 8
): PaletteSwatch[] {
  const rgb = hexToRgb(baseHex) || { r: 30, g: 58, b: 138 };
  const base = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const s = Math.max(15, base.s);
  const swatches: PaletteSwatch[] = [];

  if (scheme === 'monochromatic') {
    const minL = 16;
    const maxL = 90;
    for (let i = 0; i < count; i++) {
      const l = Math.round(maxL - (i / (count - 1)) * (maxL - minL));
      swatches.push(swatchFromHsl(base.h, base.s, l, i === Math.floor(count / 2) ? 'Base Tone' : `Tone ${i + 1}`));
    }
    return swatches;
  }

  if (scheme === 'complementary') {
    const hues = [base.h, normalizeHue(base.h + 180)];
    for (let i = 0; i < count; i++) {
      const h = hues[i % 2];
      const tier = Math.floor(i / 2);
      const lShift = tier === 0 ? 0 : tier % 2 === 1 ? 18 : -18;
      const l = clamp(base.l + lShift, 14, 90);
      swatches.push(swatchFromHsl(h, s, l, i === 0 ? 'Primary' : i === 1 ? 'Complement' : `Accent ${i}`));
    }
    return swatches;
  }

  if (scheme === 'analogous') {
    const spread = 28;
    const center = Math.floor(count / 2);
    for (let i = 0; i < count; i++) {
      const offset = (i - center) * spread;
      const l = clamp(base.l + ((i % 2 === 0 ? 0 : 8) - 4), 16, 88);
      swatches.push(swatchFromHsl(base.h + offset, base.s, l, i === center ? 'Base' : `${offset > 0 ? '+' : ''}${offset}°`));
    }
    return swatches;
  }

  // Triadic
  const triadHues = [base.h, normalizeHue(base.h + 120), normalizeHue(base.h + 240)];
  for (let i = 0; i < count; i++) {
    const h = triadHues[i % 3];
    const tier = Math.floor(i / 3);
    const lShift = tier === 0 ? 0 : tier === 1 ? 16 : -16;
    swatches.push(swatchFromHsl(h, s, clamp(base.l + lShift, 16, 88), `Triad ${i + 1}`));
  }
  return swatches;
}

export function generateShadesScale(baseHex: string, steps = 11): PaletteSwatch[] {
  const count = clamp(Math.round(steps), 3, 21);
  const baseRgb = hexToRgb(baseHex) || { r: 30, g: 58, b: 138 };
  const mid = Math.floor(count / 2);
  const out: PaletteSwatch[] = [];

  for (let i = 0; i < count; i++) {
    let r: number;
    let g: number;
    let b: number;
    if (i < mid) {
      // Mix toward white (#FFFFFF)
      const factor = (mid - i) / (mid + 0.45);
      r = clampByte(baseRgb.r + (255 - baseRgb.r) * factor);
      g = clampByte(baseRgb.g + (255 - baseRgb.g) * factor);
      b = clampByte(baseRgb.b + (255 - baseRgb.b) * factor);
    } else if (i === mid) {
      r = baseRgb.r;
      g = baseRgb.g;
      b = baseRgb.b;
    } else {
      // Mix toward black (#000000)
      const factor = (i - mid) / (count - 1 - mid + 0.45);
      r = clampByte(baseRgb.r * (1 - factor));
      g = clampByte(baseRgb.g * (1 - factor));
      b = clampByte(baseRgb.b * (1 - factor));
    }
    const hex = rgbToHex(r, g, b);
    const hsl = rgbToHsl(r, g, b);
    const label = i < mid ? `Tint ${mid - i}` : i === mid ? 'Base' : `Shade ${i - mid}`;
    out.push({ hex, rgb: { r, g, b }, hsl, role: label });
  }
  return out;
}

export function mixColors(c1: RgbColor, c2: RgbColor, ratioC2: number): RgbColor {
  const t = clamp(ratioC2, 0, 1);
  return {
    r: clampByte(c1.r * (1 - t) + c2.r * t),
    g: clampByte(c1.g * (1 - t) + c2.g * t),
    b: clampByte(c1.b * (1 - t) + c2.b * t),
  };
}

export function generateTintsShadesTones(
  baseHex: string,
  steps = 7,
  maxIntensityPct = 85
): {
  tints: PaletteSwatch[];
  shades: PaletteSwatch[];
  tones: PaletteSwatch[];
} {
  const baseRgb = hexToRgb(baseHex) || { r: 30, g: 58, b: 138 };
  const n = clamp(Math.round(steps), 3, 12);
  const maxRatio = clamp(maxIntensityPct, 10, 100) / 100;

  const buildSeries = (target: RgbColor, prefix: string): PaletteSwatch[] => {
    const list: PaletteSwatch[] = [];
    for (let i = 0; i < n; i++) {
      const ratio = n === 1 ? 0 : (i / (n - 1)) * maxRatio;
      const mixed = mixColors(baseRgb, target, ratio);
      const hex = rgbToHex(mixed.r, mixed.g, mixed.b);
      list.push({
        hex,
        rgb: mixed,
        hsl: rgbToHsl(mixed.r, mixed.g, mixed.b),
        role: i === 0 ? 'Base (0%)' : `${prefix} ${Math.round(ratio * 100)}%`,
      });
    }
    return list;
  };

  return {
    tints: buildSeries({ r: 255, g: 255, b: 255 }, '+White'),
    shades: buildSeries({ r: 0, g: 0, b: 0 }, '+Black'),
    tones: buildSeries({ r: 128, g: 128, b: 128 }, '+Gray'),
  };
}

// ============================================================================
// 4. GRADIENT CSS, SVG & CANVAS EXPORT
// ============================================================================

export function formatGradientStopCss(stop: { color: string; position: number; opacity?: number }): string {
  const alpha = stop.opacity !== undefined ? clampAlpha(stop.opacity) : 1;
  const parsed = hexToRgba(stop.color);
  const pos = `${clampPercentish(stop.position)}%`;
  if (!parsed) return `#000000 ${pos}`;
  if (alpha < 1) {
    return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${alpha}) ${pos}`;
  }
  return `${rgbToHex(parsed.r, parsed.g, parsed.b)} ${pos}`;
}

function clampPercentish(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function buildGradientCss(config: GradientConfig): string {
  const sorted = [...config.stops].sort((a, b) => a.position - b.position);
  const stopList = sorted.map((s) => formatGradientStopCss(s)).join(', ');
  const prefix = config.repeating ? 'repeating-' : '';

  if (config.type === 'linear') {
    const angle = normalizeHue(config.angle);
    return `${prefix}linear-gradient(${angle}deg, ${stopList})`;
  }
  if (config.type === 'radial') {
    const cx = clampPercentish(config.centerX);
    const cy = clampPercentish(config.centerY);
    return `${prefix}radial-gradient(${config.radialShape} at ${cx}% ${cy}%, ${stopList})`;
  }
  const angle = normalizeHue(config.angle);
  const cx = clampPercentish(config.centerX);
  const cy = clampPercentish(config.centerY);
  return `${prefix}conic-gradient(from ${angle}deg at ${cx}% ${cy}%, ${stopList})`;
}

export function buildGradientSvg(config: GradientConfig, width = 1200, height = 800): string {
  const sorted = [...config.stops].sort((a, b) => a.position - b.position);
  const stopsXml = sorted
    .map((s) => {
      const hex = rgbToHex(...Object.values(hexToRgb(s.color) || { r: 0, g: 0, b: 0 }) as [number, number, number]);
      const op = s.opacity !== undefined ? clampAlpha(s.opacity) : 1;
      return `      <stop offset="${clampPercentish(s.position)}%" stop-color="${hex}" stop-opacity="${op}" />`;
    })
    .join('\n');

  if (config.type === 'radial') {
    const cx = clampPercentish(config.centerX);
    const cy = clampPercentish(config.centerY);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="grad" cx="${cx}%" cy="${cy}%" r="70%">
${stopsXml}
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#grad)" />
</svg>`;
  }

  // Linear gradient (or conic fallback in SVG via linear coordinates)
  const rad = ((normalizeHue(config.angle) - 90) * Math.PI) / 180;
  const x1 = roundTo(50 - Math.cos(rad) * 50, 2);
  const y1 = roundTo(50 - Math.sin(rad) * 50, 2);
  const x2 = roundTo(50 + Math.cos(rad) * 50, 2);
  const y2 = roundTo(50 + Math.sin(rad) * 50, 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="grad" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">
${stopsXml}
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#grad)" />
</svg>`;
}

export function renderGradientToCanvas(config: GradientConfig, width = 1200, height = 800): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const sorted = [...config.stops].sort((a, b) => a.position - b.position);

  let grad: CanvasGradient;
  if (config.type === 'radial') {
    const cx = (clampPercentish(config.centerX) / 100) * width;
    const cy = (clampPercentish(config.centerY) / 100) * height;
    const r = Math.hypot(width, height) * 0.55;
    grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  } else if (config.type === 'conic' && typeof ctx.createConicGradient === 'function') {
    const cx = (clampPercentish(config.centerX) / 100) * width;
    const cy = (clampPercentish(config.centerY) / 100) * height;
    const rad = ((normalizeHue(config.angle) - 90) * Math.PI) / 180;
    grad = ctx.createConicGradient(rad, cx, cy);
  } else {
    const rad = ((normalizeHue(config.angle) - 90) * Math.PI) / 180;
    const halfSpan = Math.abs(Math.cos(rad) * (width / 2)) + Math.abs(Math.sin(rad) * (height / 2));
    const cx = width / 2;
    const cy = height / 2;
    grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * halfSpan,
      cy - Math.sin(rad) * halfSpan,
      cx + Math.cos(rad) * halfSpan,
      cy + Math.sin(rad) * halfSpan
    );
  }

  for (const s of sorted) {
    const parsed = hexToRgba(s.color) || { r: 0, g: 0, b: 0, a: 1 };
    const a = s.opacity !== undefined ? clampAlpha(s.opacity) : parsed.a;
    grad.addColorStop(clampPercentish(s.position) / 100, `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${a})`);
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  return canvas;
}

// ============================================================================
// 5. IMAGE DOMINANT COLOR EXTRACTION (Client-side Quantization & Clustering)
// ============================================================================

/**
 * Extracts dominant palette colors from RGBA pixel buffer locally in browser/worker.
 * Uses 4-bit-per-channel color histogram quantization + perceptual distance merging.
 */
export function extractDominantColorsFromPixels(
  rgbaData: Uint8ClampedArray,
  maxColors = 8,
  minDistance = 36
): ExtractedColorStat[] {
  const buckets = new Map<number, { count: number; sumR: number; sumG: number; sumB: number }>();
  let totalPixels = 0;

  for (let i = 0; i < rgbaData.length; i += 4) {
    const alpha = rgbaData[i + 3];
    if (alpha < 128) continue; // Ignore transparent pixels
    const r = rgbaData[i];
    const g = rgbaData[i + 1];
    const b = rgbaData[i + 2];

    // 5-bit quantization key (32x32x32 = 32,768 max bins)
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const existing = buckets.get(key);
    if (existing) {
      existing.count++;
      existing.sumR += r;
      existing.sumG += g;
      existing.sumB += b;
    } else {
      buckets.set(key, { count: 1, sumR: r, sumG: g, sumB: b });
    }
    totalPixels++;
  }

  if (totalPixels === 0) return [];

  const sortedBins = Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .map((bin) => ({
      r: clampByte(bin.sumR / bin.count),
      g: clampByte(bin.sumG / bin.count),
      b: clampByte(bin.sumB / bin.count),
      count: bin.count,
    }));

  const clusters: Array<{ r: number; g: number; b: number; count: number; sumR: number; sumG: number; sumB: number }> = [];

  for (const bin of sortedBins) {
    let merged = false;
    for (const c of clusters) {
      const dist = Math.hypot(bin.r - c.r, bin.g - c.g, bin.b - c.b);
      if (dist < minDistance) {
        c.count += bin.count;
        c.sumR += bin.r * bin.count;
        c.sumG += bin.g * bin.count;
        c.sumB += bin.b * bin.count;
        c.r = clampByte(c.sumR / c.count);
        c.g = clampByte(c.sumG / c.count);
        c.b = clampByte(c.sumB / c.count);
        merged = true;
        break;
      }
    }
    if (!merged && clusters.length < 48) {
      clusters.push({
        r: bin.r,
        g: bin.g,
        b: bin.b,
        count: bin.count,
        sumR: bin.r * bin.count,
        sumG: bin.g * bin.count,
        sumB: bin.b * bin.count,
      });
    }
  }

  clusters.sort((a, b) => b.count - a.count);
  const top = clusters.slice(0, clamp(maxColors, 1, 24));

  return top.map((c) => {
    const rgb = { r: c.r, g: c.g, b: c.b };
    return {
      hex: rgbToHex(c.r, c.g, c.b),
      rgb,
      hsl: rgbToHsl(c.r, c.g, c.b),
      count: c.count,
      percentage: roundTo((c.count / totalPixels) * 100, 1),
    };
  });
}

// ============================================================================
// 6. RANDOM COLOR GENERATION
// ============================================================================

export function generateRandomHexColor(options: {
  saturationRange?: [number, number];
  lightnessRange?: [number, number];
} = {}): string {
  if (!options.saturationRange && !options.lightnessRange) {
    const r = cryptoRandomInt(256);
    const g = cryptoRandomInt(256);
    const b = cryptoRandomInt(256);
    return rgbToHex(r, g, b);
  }
  const [sMin, sMax] = options.saturationRange || [35, 95];
  const [lMin, lMax] = options.lightnessRange || [25, 75];
  const h = cryptoRandomInt(360);
  const s = sMin + cryptoRandomInt(Math.max(1, sMax - sMin + 1));
  const l = lMin + cryptoRandomInt(Math.max(1, lMax - lMin + 1));
  return hslToHex(h, s, l);
}

export function generateRandomColorBatch(
  count: number,
  lockedColors: Array<string | null> = [],
  options: { saturationRange?: [number, number]; lightnessRange?: [number, number] } = {}
): string[] {
  const n = clamp(Math.round(count), 1, 24);
  const result: string[] = [];
  for (let i = 0; i < n; i++) {
    const locked = lockedColors[i];
    if (locked && /^#[0-9A-Fa-f]{6}$/.test(locked)) {
      result.push(locked.toUpperCase());
    } else {
      result.push(generateRandomHexColor(options));
    }
  }
  return result;
}

export { rgbToHex, hslToHex, hexToRgb, rgbToHsl };
