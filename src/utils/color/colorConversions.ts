import type {
  CmykColor,
  ColorFormatName,
  ColorParseResult,
  HslColor,
  HslaColor,
  RgbColor,
  RgbaColor,
} from './colorTypes';

export const CMYK_APPROXIMATION_NOTE =
  'CMYK ↔ RGB conversion uses a standard device-independent mathematical approximation. Printed output varies depending on ICC color profiles, ink formulation, paper stock, and press calibration.';

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function roundTo(val: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

export function clampByte(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(255, Math.round(val)));
}

export function normalizeHue(hue: number): number {
  if (!Number.isFinite(hue)) return 0;
  const mod = ((hue % 360) + 360) % 360;
  const rounded = Math.round(mod);
  return rounded === 360 ? 0 : rounded;
}

export function clampPercent(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function clampAlpha(alpha: number): number {
  if (!Number.isFinite(alpha)) return 1;
  return roundTo(Math.max(0, Math.min(1, alpha)), 2);
}

export function validateRgb(r: number, g: number, b: number): string | null {
  for (const [label, v] of [
    ['Red (R)', r],
    ['Green (G)', g],
    ['Blue (B)', b],
  ] as const) {
    if (!Number.isFinite(v)) return `${label} must be a finite number.`;
    if (v < 0 || v > 255) return `${label} must be between 0 and 255.`;
  }
  return null;
}

export function validateHsl(h: number, s: number, l: number): string | null {
  if (!Number.isFinite(h)) return 'Hue (H) must be a finite number.';
  if (!Number.isFinite(s) || s < 0 || s > 100) return 'Saturation (S) must be between 0% and 100%.';
  if (!Number.isFinite(l) || l < 0 || l > 100) return 'Lightness (L) must be between 0% and 100%.';
  return null;
}

export function validateCmyk(c: number, m: number, y: number, k: number): string | null {
  for (const [label, v] of [
    ['Cyan (C)', c],
    ['Magenta (M)', m],
    ['Yellow (Y)', y],
    ['Key / Black (K)', k],
  ] as const) {
    if (!Number.isFinite(v) || v < 0 || v > 100) {
      return `${label} must be between 0% and 100%.`;
    }
  }
  return null;
}

export function validateAlpha(a: number): string | null {
  if (!Number.isFinite(a) || a < 0 || a > 1) {
    return 'Alpha (A) must be between 0 and 1.';
  }
  return null;
}

/**
 * Validates and expands 3, 4, 6, or 8 digit HEX strings strictly.
 * Never silently converts invalid strings.
 */
export function parseHex(
  input: string,
  options: { allowAlpha?: boolean } = { allowAlpha: true }
): { ok: true; rgba: RgbaColor; hex: string; hexa: string; hasAlpha: boolean } | { ok: false; error: string } {
  const allowAlpha = options.allowAlpha ?? true;
  const trimmed = String(input ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'HEX value cannot be empty. Enter a 3-digit (#F60) or 6-digit (#FF6600) HEX color.' };
  }
  const clean = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (!/^[0-9a-fA-F]+$/.test(clean)) {
    return { ok: false, error: 'HEX code may only contain hexadecimal digits (0–9, A–F).' };
  }

  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    const hex = rgbToHex(r, g, b);
    return { ok: true, rgba: { r, g, b, a: 1 }, hex, hexa: `${hex}FF`, hasAlpha: false };
  }

  if (clean.length === 6) {
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    const hex = rgbToHex(r, g, b);
    return { ok: true, rgba: { r, g, b, a: 1 }, hex, hexa: `${hex}FF`, hasAlpha: false };
  }

  if (clean.length === 4) {
    if (!allowAlpha) {
      return { ok: false, error: '4-digit HEX with alpha is not enabled here; enter 3 or 6 HEX digits.' };
    }
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    const aByte = parseInt(clean[3] + clean[3], 16);
    const a = clampAlpha(aByte / 255);
    const hex = rgbToHex(r, g, b);
    const hexa = rgbaToHex8(r, g, b, a);
    return { ok: true, rgba: { r, g, b, a }, hex, hexa, hasAlpha: true };
  }

  if (clean.length === 8) {
    if (!allowAlpha) {
      return { ok: false, error: '8-digit HEX with alpha is not enabled here; enter 3 or 6 HEX digits.' };
    }
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const aByte = parseInt(clean.slice(6, 8), 16);
    const a = clampAlpha(aByte / 255);
    const hex = rgbToHex(r, g, b);
    const hexa = `${hex}${clean.slice(6, 8).toUpperCase()}`;
    return { ok: true, rgba: { r, g, b, a }, hex, hexa, hasAlpha: true };
  }

  return {
    ok: false,
    error: allowAlpha
      ? 'HEX must be 3, 4, 6, or 8 hexadecimal digits (e.g. #1E3A8A or #1E3A8ACC).'
      : 'HEX must be 3 or 6 hexadecimal digits (e.g. #F60 or #FF6600).',
  };
}

export function normalizeHex(input: string): string | null {
  const res = parseHex(input, { allowAlpha: false });
  return res.ok ? res.hex : null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByteHex = (v: number) => clampByte(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${toByteHex(r)}${toByteHex(g)}${toByteHex(b)}`;
}

export function rgbaToHex8(r: number, g: number, b: number, a = 1): string {
  const aByte = clampByte(clampAlpha(a) * 255);
  return `${rgbToHex(r, g, b)}${aByte.toString(16).padStart(2, '0').toUpperCase()}`;
}

export function hexToRgb(hex: string): RgbColor | null {
  const res = parseHex(hex, { allowAlpha: false });
  if (!res.ok) return null;
  return { r: res.rgba.r, g: res.rgba.g, b: res.rgba.b };
}

export function hexToRgba(hex: string): RgbaColor | null {
  const res = parseHex(hex, { allowAlpha: true });
  return res.ok ? res.rgba : null;
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return {
    h: normalizeHue(h),
    s: clampPercent(s * 100),
    l: clampPercent(l * 100),
  };
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hue = normalizeHue(h);
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;

  if (sat === 0) {
    const v = clampByte(light * 255);
    return { r: v, g: v, b: v };
  }

  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hue < 60) {
    rp = c; gp = x; bp = 0;
  } else if (hue < 120) {
    rp = x; gp = c; bp = 0;
  } else if (hue < 180) {
    rp = 0; gp = c; bp = x;
  } else if (hue < 240) {
    rp = 0; gp = x; bp = c;
  } else if (hue < 300) {
    rp = x; gp = 0; bp = c;
  } else {
    rp = c; gp = 0; bp = x;
  }

  return {
    r: clampByte((rp + m) * 255),
    g: clampByte((gp + m) * 255),
    b: clampByte((bp + m) * 255),
  };
}

export function hexToHsl(hex: string): HslColor | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  return rgbToHsl(rgb.r, rgb.g, rgb.b);
}

export function hslToHex(h: number, s: number, l: number): string {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

export function rgbToCmyk(r: number, g: number, b: number, decimals = 0): CmykColor {
  const rn = clampByte(r) / 255;
  const gn = clampByte(g) / 255;
  const bn = clampByte(b) / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1 - 1e-9) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const c = ((1 - rn - k) / (1 - k)) * 100;
  const m = ((1 - gn - k) / (1 - k)) * 100;
  const y = ((1 - bn - k) / (1 - k)) * 100;
  return {
    c: roundTo(clamp(c, 0, 100), decimals),
    m: roundTo(clamp(m, 0, 100), decimals),
    y: roundTo(clamp(y, 0, 100), decimals),
    k: roundTo(clamp(k * 100, 0, 100), decimals),
  };
}

export function cmykToRgb(c: number, m: number, y: number, k: number): RgbColor {
  const cn = clamp(c, 0, 100) / 100;
  const mn = clamp(m, 0, 100) / 100;
  const yn = clamp(y, 0, 100) / 100;
  const kn = clamp(k, 0, 100) / 100;
  return {
    r: clampByte(255 * (1 - cn) * (1 - kn)),
    g: clampByte(255 * (1 - mn) * (1 - kn)),
    b: clampByte(255 * (1 - yn) * (1 - kn)),
  };
}

export function formatHex(rgba: RgbColor): string {
  return rgbToHex(rgba.r, rgba.g, rgba.b);
}

export function formatRgb(rgb: RgbColor): string {
  return `rgb(${clampByte(rgb.r)}, ${clampByte(rgb.g)}, ${clampByte(rgb.b)})`;
}

export function formatRgba(rgba: RgbaColor): string {
  return `rgba(${clampByte(rgba.r)}, ${clampByte(rgba.g)}, ${clampByte(rgba.b)}, ${clampAlpha(rgba.a)})`;
}

export function formatHsl(hsl: HslColor): string {
  return `hsl(${normalizeHue(hsl.h)}, ${clampPercent(hsl.s)}%, ${clampPercent(hsl.l)}%)`;
}

export function formatHsla(hsla: HslaColor): string {
  return `hsla(${normalizeHue(hsla.h)}, ${clampPercent(hsla.s)}%, ${clampPercent(hsla.l)}%, ${clampAlpha(hsla.a)})`;
}

export function formatCmyk(cmyk: CmykColor): string {
  return `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;
}

function buildSuccessFromRgba(rgba: RgbaColor, detectedFormat: ColorFormatName): ColorParseResult {
  const normRgba: RgbaColor = {
    r: clampByte(rgba.r),
    g: clampByte(rgba.g),
    b: clampByte(rgba.b),
    a: clampAlpha(rgba.a),
  };
  const hsl = rgbToHsl(normRgba.r, normRgba.g, normRgba.b);
  return {
    ok: true,
    rgba: normRgba,
    hex: rgbToHex(normRgba.r, normRgba.g, normRgba.b),
    hexa: rgbaToHex8(normRgba.r, normRgba.g, normRgba.b, normRgba.a),
    hsl,
    hsla: { ...hsl, a: normRgba.a },
    cmyk: rgbToCmyk(normRgba.r, normRgba.g, normRgba.b, 0),
    detectedFormat,
  };
}

/**
 * Parses HEX, RGB, RGBA, HSL, HSLA, or CMYK string strictly with explicit error reporting.
 */
export function parseCssColor(raw: string): ColorParseResult {
  const input = String(raw ?? '').trim();
  if (!input) {
    return { ok: false, error: 'Enter a color in HEX, RGB, RGBA, HSL, HSLA, or CMYK format.' };
  }

  // Try HEX
  if (input.startsWith('#') || /^[0-9a-fA-F]{3,8}$/.test(input)) {
    const parsed = parseHex(input, { allowAlpha: true });
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return buildSuccessFromRgba(parsed.rgba, parsed.hasAlpha ? 'hexa' : 'hex');
  }

  // Try rgb(...) or rgba(...)
  const rgbMatch = input.match(
    /^rgba?\(\s*([-+]?\d*\.?\d+)\s*[,\s]\s*([-+]?\d*\.?\d+)\s*[,\s]\s*([-+]?\d*\.?\d+)(?:\s*[,/]\s*([-+]?\d*\.?\d+%?))?\s*\)$/i
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    const err = validateRgb(r, g, b);
    if (err) return { ok: false, error: err };

    let a = 1;
    let isRgba = input.toLowerCase().startsWith('rgba(') || rgbMatch[4] !== undefined;
    if (rgbMatch[4] !== undefined) {
      const rawA = rgbMatch[4];
      a = rawA.endsWith('%') ? Number(rawA.slice(0, -1)) / 100 : Number(rawA);
      const aErr = validateAlpha(a);
      if (aErr) return { ok: false, error: aErr };
      isRgba = true;
    }
    return buildSuccessFromRgba({ r: Math.round(r), g: Math.round(g), b: Math.round(b), a }, isRgba ? 'rgba' : 'rgb');
  }

  // Try hsl(...) or hsla(...)
  const hslMatch = input.match(
    /^hsla?\(\s*([-+]?\d*\.?\d+)(?:deg)?\s*[,\s]\s*([-+]?\d*\.?\d+)%?\s*[,\s]\s*([-+]?\d*\.?\d+)%?(?:\s*[,/]\s*([-+]?\d*\.?\d+%?))?\s*\)$/i
  );
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const s = Number(hslMatch[2]);
    const l = Number(hslMatch[3]);
    const err = validateHsl(h, s, l);
    if (err) return { ok: false, error: err };

    let a = 1;
    let isHsla = input.toLowerCase().startsWith('hsla(') || hslMatch[4] !== undefined;
    if (hslMatch[4] !== undefined) {
      const rawA = hslMatch[4];
      a = rawA.endsWith('%') ? Number(rawA.slice(0, -1)) / 100 : Number(rawA);
      const aErr = validateAlpha(a);
      if (aErr) return { ok: false, error: aErr };
      isHsla = true;
    }
    const rgb = hslToRgb(h, s, l);
    return buildSuccessFromRgba({ ...rgb, a }, isHsla ? 'hsla' : 'hsl');
  }

  // Try cmyk(c%, m%, y%, k%)
  const cmykMatch = input.match(
    /^cmyk\(\s*([-+]?\d*\.?\d+)%?\s*[,\s]\s*([-+]?\d*\.?\d+)%?\s*[,\s]\s*([-+]?\d*\.?\d+)%?\s*[,\s]\s*([-+]?\d*\.?\d+)%?\s*\)$/i
  );
  if (cmykMatch) {
    const c = Number(cmykMatch[1]);
    const m = Number(cmykMatch[2]);
    const y = Number(cmykMatch[3]);
    const k = Number(cmykMatch[4]);
    const err = validateCmyk(c, m, y, k);
    if (err) return { ok: false, error: err };
    const rgb = cmykToRgb(c, m, y, k);
    return buildSuccessFromRgba({ ...rgb, a: 1 }, 'cmyk');
  }

  return {
    ok: false,
    error: 'Unrecognized color syntax. Use #RRGGBB, rgb(r, g, b), rgba(r, g, b, a), hsl(h, s%, l%), hsla(...), or cmyk(c%, m%, y%, k%).',
  };
}
