export interface RgbColor {
  r: number; // 0-255 integer
  g: number; // 0-255 integer
  b: number; // 0-255 integer
}

export interface RgbaColor extends RgbColor {
  a: number; // 0-1 rounded to 2 decimal places
}

export interface HslColor {
  h: number; // 0-360 integer (360 normalized to 0)
  s: number; // 0-100 integer
  l: number; // 0-100 integer
}

export interface HslaColor extends HslColor {
  a: number; // 0-1
}

export interface CmykColor {
  c: number; // 0-100
  m: number; // 0-100
  y: number; // 0-100
  k: number; // 0-100
}

export type ColorFormatName = 'hex' | 'hexa' | 'rgb' | 'rgba' | 'hsl' | 'hsla' | 'cmyk';

export interface ColorParseSuccess {
  ok: true;
  rgba: RgbaColor;
  hex: string;      // #RRGGBB
  hexa: string;     // #RRGGBBAA
  hsl: HslColor;
  hsla: HslaColor;
  cmyk: CmykColor;
  detectedFormat: ColorFormatName;
}

export interface ColorParseFailure {
  ok: false;
  error: string;
}

export type ColorParseResult = ColorParseSuccess | ColorParseFailure;

export type HarmonyScheme =
  | 'monochromatic'
  | 'complementary'
  | 'split-complementary'
  | 'analogous'
  | 'triadic'
  | 'tetradic';

export interface PaletteSwatch {
  hex: string;
  rgb: RgbColor;
  hsl: HslColor;
  role?: string;
}

export interface WcagContrastEvaluation {
  ratio: number;
  ratioLabel: string;
  foregroundLuminance: number;
  backgroundLuminance: number;
  aaNormal: boolean;      // >= 4.5
  aaLarge: boolean;       // >= 3.0
  aaUi: boolean;          // >= 3.0
  aaaNormal: boolean;     // >= 7.0
  aaaLarge: boolean;      // >= 4.5
  grade: 'AAA' | 'AA' | 'AA Large' | 'Fail';
}

export type ColorBlindnessType =
  | 'normal'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia';

export interface NamedColorEntry {
  name: string;
  hex: string;
  category: 'CSS' | 'Design';
}

export interface NamedColorMatch extends NamedColorEntry {
  rgb: RgbColor;
  deltaE: number;       // Perceptual CIELAB ΔE76 distance
  rgbDistance: number;   // Euclidean RGB distance
  exact: boolean;
}

export interface GradientStop {
  id: string;
  color: string; // #RRGGBB
  position: number; // 0-100
  opacity?: number; // 0-1
}

export type GradientType = 'linear' | 'radial' | 'conic';

export interface GradientConfig {
  type: GradientType;
  angle: number; // 0-360 for linear / conic
  radialShape: 'circle' | 'ellipse';
  centerX: number; // 0-100
  centerY: number; // 0-100
  repeating?: boolean;
  stops: GradientStop[];
}

export interface ExtractedColorStat {
  hex: string;
  rgb: RgbColor;
  hsl: HslColor;
  count: number;
  percentage: number;
  roles?: string[];
}

export interface SavedPalette {
  id: string;
  name: string;
  colors: string[]; // canonical #RRGGBB uppercase
  createdAt: string;
  updatedAt: string;
}
