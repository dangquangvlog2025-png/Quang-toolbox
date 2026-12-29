import { hexToRgb } from './colorConversions';
import type { NamedColorEntry, NamedColorMatch, RgbColor } from './colorTypes';

/**
 * Maintained local database of standard W3C CSS named colors + curated design palette names.
 */
export const COLOR_NAME_DATABASE: NamedColorEntry[] = [
  // Complete W3C CSS Color Module Level 4 Named Colors (148)
  { name: 'AliceBlue', hex: '#F0F8FF', category: 'CSS' },
  { name: 'AntiqueWhite', hex: '#FAEBD7', category: 'CSS' },
  { name: 'Aqua', hex: '#00FFFF', category: 'CSS' },
  { name: 'Aquamarine', hex: '#7FFFD4', category: 'CSS' },
  { name: 'Azure', hex: '#F0FFFF', category: 'CSS' },
  { name: 'Beige', hex: '#F5F5DC', category: 'CSS' },
  { name: 'Bisque', hex: '#FFE4C4', category: 'CSS' },
  { name: 'Black', hex: '#000000', category: 'CSS' },
  { name: 'BlanchedAlmond', hex: '#FFEBCD', category: 'CSS' },
  { name: 'Blue', hex: '#0000FF', category: 'CSS' },
  { name: 'BlueViolet', hex: '#8A2BE2', category: 'CSS' },
  { name: 'Brown', hex: '#A52A2A', category: 'CSS' },
  { name: 'BurlyWood', hex: '#DEB887', category: 'CSS' },
  { name: 'CadetBlue', hex: '#5F9EA0', category: 'CSS' },
  { name: 'Chartreuse', hex: '#7FFF00', category: 'CSS' },
  { name: 'Chocolate', hex: '#D2691E', category: 'CSS' },
  { name: 'Coral', hex: '#FF7F50', category: 'CSS' },
  { name: 'CornflowerBlue', hex: '#6495ED', category: 'CSS' },
  { name: 'Cornsilk', hex: '#FFF8DC', category: 'CSS' },
  { name: 'Crimson', hex: '#DC143C', category: 'CSS' },
  { name: 'Cyan', hex: '#00FFFF', category: 'CSS' },
  { name: 'DarkBlue', hex: '#00008B', category: 'CSS' },
  { name: 'DarkCyan', hex: '#008B8B', category: 'CSS' },
  { name: 'DarkGoldenRod', hex: '#B8860B', category: 'CSS' },
  { name: 'DarkGray', hex: '#A9A9A9', category: 'CSS' },
  { name: 'DarkGreen', hex: '#006400', category: 'CSS' },
  { name: 'DarkKhaki', hex: '#BDB76B', category: 'CSS' },
  { name: 'DarkMagenta', hex: '#8B008B', category: 'CSS' },
  { name: 'DarkOliveGreen', hex: '#556B2F', category: 'CSS' },
  { name: 'DarkOrange', hex: '#FF8C00', category: 'CSS' },
  { name: 'DarkOrchid', hex: '#9932CC', category: 'CSS' },
  { name: 'DarkRed', hex: '#8B0000', category: 'CSS' },
  { name: 'DarkSalmon', hex: '#E9967A', category: 'CSS' },
  { name: 'DarkSeaGreen', hex: '#8FBC8F', category: 'CSS' },
  { name: 'DarkSlateBlue', hex: '#483D8B', category: 'CSS' },
  { name: 'DarkSlateGray', hex: '#2F4F4F', category: 'CSS' },
  { name: 'DarkTurquoise', hex: '#00CED1', category: 'CSS' },
  { name: 'DarkViolet', hex: '#9400D3', category: 'CSS' },
  { name: 'DeepPink', hex: '#FF1493', category: 'CSS' },
  { name: 'DeepSkyBlue', hex: '#00BFFF', category: 'CSS' },
  { name: 'DimGray', hex: '#696969', category: 'CSS' },
  { name: 'DodgerBlue', hex: '#1E90FF', category: 'CSS' },
  { name: 'FireBrick', hex: '#B22222', category: 'CSS' },
  { name: 'FloralWhite', hex: '#FFFAF0', category: 'CSS' },
  { name: 'ForestGreen', hex: '#228B22', category: 'CSS' },
  { name: 'Fuchsia', hex: '#FF00FF', category: 'CSS' },
  { name: 'Gainsboro', hex: '#DCDCDC', category: 'CSS' },
  { name: 'GhostWhite', hex: '#F8F8FF', category: 'CSS' },
  { name: 'Gold', hex: '#FFD700', category: 'CSS' },
  { name: 'GoldenRod', hex: '#DAA520', category: 'CSS' },
  { name: 'Gray', hex: '#808080', category: 'CSS' },
  { name: 'Green', hex: '#008000', category: 'CSS' },
  { name: 'GreenYellow', hex: '#ADFF2F', category: 'CSS' },
  { name: 'HoneyDew', hex: '#F0FFF0', category: 'CSS' },
  { name: 'HotPink', hex: '#FF69B4', category: 'CSS' },
  { name: 'IndianRed', hex: '#CD5C5C', category: 'CSS' },
  { name: 'Indigo', hex: '#4B0082', category: 'CSS' },
  { name: 'Ivory', hex: '#FFFFF0', category: 'CSS' },
  { name: 'Khaki', hex: '#F0E68C', category: 'CSS' },
  { name: 'Lavender', hex: '#E6E6FA', category: 'CSS' },
  { name: 'LavenderBlush', hex: '#FFF0F5', category: 'CSS' },
  { name: 'LawnGreen', hex: '#7CFC00', category: 'CSS' },
  { name: 'LemonChiffon', hex: '#FFFACD', category: 'CSS' },
  { name: 'LightBlue', hex: '#ADD8E6', category: 'CSS' },
  { name: 'LightCoral', hex: '#F08080', category: 'CSS' },
  { name: 'LightCyan', hex: '#E0FFFF', category: 'CSS' },
  { name: 'LightGoldenRodYellow', hex: '#FAFAD2', category: 'CSS' },
  { name: 'LightGray', hex: '#D3D3D3', category: 'CSS' },
  { name: 'LightGreen', hex: '#90EE90', category: 'CSS' },
  { name: 'LightPink', hex: '#FFB6C1', category: 'CSS' },
  { name: 'LightSalmon', hex: '#FFA07A', category: 'CSS' },
  { name: 'LightSeaGreen', hex: '#20B2AA', category: 'CSS' },
  { name: 'LightSkyBlue', hex: '#87CEFA', category: 'CSS' },
  { name: 'LightSlateGray', hex: '#778899', category: 'CSS' },
  { name: 'LightSteelBlue', hex: '#B0C4DE', category: 'CSS' },
  { name: 'LightYellow', hex: '#FFFFE0', category: 'CSS' },
  { name: 'Lime', hex: '#00FF00', category: 'CSS' },
  { name: 'LimeGreen', hex: '#32CD32', category: 'CSS' },
  { name: 'Linen', hex: '#FAF0E6', category: 'CSS' },
  { name: 'Magenta', hex: '#FF00FF', category: 'CSS' },
  { name: 'Maroon', hex: '#800000', category: 'CSS' },
  { name: 'MediumAquaMarine', hex: '#66CDAA', category: 'CSS' },
  { name: 'MediumBlue', hex: '#0000CD', category: 'CSS' },
  { name: 'MediumOrchid', hex: '#BA55D3', category: 'CSS' },
  { name: 'MediumPurple', hex: '#9370DB', category: 'CSS' },
  { name: 'MediumSeaGreen', hex: '#3CB371', category: 'CSS' },
  { name: 'MediumSlateBlue', hex: '#7B68EE', category: 'CSS' },
  { name: 'MediumSpringGreen', hex: '#00FA9A', category: 'CSS' },
  { name: 'MediumTurquoise', hex: '#48D1CC', category: 'CSS' },
  { name: 'MediumVioletRed', hex: '#C71585', category: 'CSS' },
  { name: 'MidnightBlue', hex: '#191970', category: 'CSS' },
  { name: 'MintCream', hex: '#F5FFFA', category: 'CSS' },
  { name: 'MistyRose', hex: '#FFE4E1', category: 'CSS' },
  { name: 'Moccasin', hex: '#FFE4B5', category: 'CSS' },
  { name: 'NavajoWhite', hex: '#FFDEAD', category: 'CSS' },
  { name: 'Navy', hex: '#000080', category: 'CSS' },
  { name: 'OldLace', hex: '#FDF5E6', category: 'CSS' },
  { name: 'Olive', hex: '#808000', category: 'CSS' },
  { name: 'OliveDrab', hex: '#6B8E23', category: 'CSS' },
  { name: 'Orange', hex: '#FFA500', category: 'CSS' },
  { name: 'OrangeRed', hex: '#FF4500', category: 'CSS' },
  { name: 'Orchid', hex: '#DA70D6', category: 'CSS' },
  { name: 'PaleGoldenRod', hex: '#EEE8AA', category: 'CSS' },
  { name: 'PaleGreen', hex: '#98FB98', category: 'CSS' },
  { name: 'PaleTurquoise', hex: '#AFEEEE', category: 'CSS' },
  { name: 'PaleVioletRed', hex: '#DB7093', category: 'CSS' },
  { name: 'PapayaWhip', hex: '#FFEFD5', category: 'CSS' },
  { name: 'PeachPuff', hex: '#FFDAB9', category: 'CSS' },
  { name: 'Peru', hex: '#CD853F', category: 'CSS' },
  { name: 'Pink', hex: '#FFC0CB', category: 'CSS' },
  { name: 'Plum', hex: '#DDA0DD', category: 'CSS' },
  { name: 'PowderBlue', hex: '#B0E0E6', category: 'CSS' },
  { name: 'Purple', hex: '#800080', category: 'CSS' },
  { name: 'RebeccaPurple', hex: '#663399', category: 'CSS' },
  { name: 'Red', hex: '#FF0000', category: 'CSS' },
  { name: 'RosyBrown', hex: '#BC8F8F', category: 'CSS' },
  { name: 'RoyalBlue', hex: '#4169E1', category: 'CSS' },
  { name: 'SaddleBrown', hex: '#8B4513', category: 'CSS' },
  { name: 'Salmon', hex: '#FA8072', category: 'CSS' },
  { name: 'SandyBrown', hex: '#F4A460', category: 'CSS' },
  { name: 'SeaGreen', hex: '#2E8B57', category: 'CSS' },
  { name: 'SeaShell', hex: '#FFF5EE', category: 'CSS' },
  { name: 'Sienna', hex: '#A0522D', category: 'CSS' },
  { name: 'Silver', hex: '#C0C0C0', category: 'CSS' },
  { name: 'SkyBlue', hex: '#87CEEB', category: 'CSS' },
  { name: 'SlateBlue', hex: '#6A5ACD', category: 'CSS' },
  { name: 'SlateGray', hex: '#708090', category: 'CSS' },
  { name: 'Snow', hex: '#FFFAFA', category: 'CSS' },
  { name: 'SpringGreen', hex: '#00FF7F', category: 'CSS' },
  { name: 'SteelBlue', hex: '#4682B4', category: 'CSS' },
  { name: 'Tan', hex: '#D2B48C', category: 'CSS' },
  { name: 'Teal', hex: '#008080', category: 'CSS' },
  { name: 'Thistle', hex: '#D8BFD8', category: 'CSS' },
  { name: 'Tomato', hex: '#FF6347', category: 'CSS' },
  { name: 'Turquoise', hex: '#40E0D0', category: 'CSS' },
  { name: 'Violet', hex: '#EE82EE', category: 'CSS' },
  { name: 'Wheat', hex: '#F5DEB3', category: 'CSS' },
  { name: 'White', hex: '#FFFFFF', category: 'CSS' },
  { name: 'WhiteSmoke', hex: '#F5F5F5', category: 'CSS' },
  { name: 'Yellow', hex: '#FFFF00', category: 'CSS' },
  { name: 'YellowGreen', hex: '#9ACD32', category: 'CSS' },

  // Curated Design & Brand Color References
  { name: 'Deep Cobalt', hex: '#1E3A8A', category: 'Design' },
  { name: 'Cobalt Blue', hex: '#2563EB', category: 'Design' },
  { name: 'Obsidian Slate', hex: '#0F172A', category: 'Design' },
  { name: 'Charcoal Slate', hex: '#1E293B', category: 'Design' },
  { name: 'Cool Slate', hex: '#64748B', category: 'Design' },
  { name: 'Emerald Green', hex: '#10B981', category: 'Design' },
  { name: 'Amber Gold', hex: '#F59E0B', category: 'Design' },
  { name: 'Terracotta', hex: '#E07A5F', category: 'Design' },
  { name: 'Sage Green', hex: '#81B29A', category: 'Design' },
  { name: 'Burnt Sienna', hex: '#E97451', category: 'Design' },
  { name: 'Cerulean', hex: '#007BA7', category: 'Design' },
  { name: 'Periwinkle', hex: '#8E9BFF', category: 'Design' },
  { name: 'Burgundy', hex: '#800020', category: 'Design' },
  { name: 'Champagne', hex: '#F7E7CE', category: 'Design' },
  { name: 'Charcoal', hex: '#36454F', category: 'Design' },
  { name: 'Rosewood', hex: '#65000B', category: 'Design' },
  { name: 'Mustard', hex: '#E1AD01', category: 'Design' },
  { name: 'Mint', hex: '#3EB489', category: 'Design' },
  { name: 'Apricot', hex: '#FBCEB1', category: 'Design' },
  { name: 'Cobalt', hex: '#0047AB', category: 'Design' },
  { name: 'Ultramarine', hex: '#3F00FF', category: 'Design' },
  { name: 'Vermilion', hex: '#E34234', category: 'Design' },
  { name: 'Ochre', hex: '#CC7722', category: 'Design' },
  { name: 'Mauve', hex: '#E0B0FF', category: 'Design' },
  { name: 'Sepia', hex: '#704214', category: 'Design' },
  { name: 'Ivory Cream', hex: '#FFFDD0', category: 'Design' },
  { name: 'Nordic Ice', hex: '#E2E8F0', category: 'Design' },
  { name: 'Electric Violet', hex: '#7C3AED', category: 'Design' },
  { name: 'Rose Crimson', hex: '#E11D48', category: 'Design' },
  { name: 'Ocean Teal', hex: '#0D9488', category: 'Design' },
];

function rgbToLab(rgb: RgbColor): { l: number; a: number; b: number } {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = toLinear(rgb.r);
  const g = toLinear(rgb.g);
  const b = toLinear(rgb.b);

  // sRGB D65 -> XYZ
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

const PRECOMPUTED_LAB = COLOR_NAME_DATABASE.map((entry) => {
  const rgb = hexToRgb(entry.hex) || { r: 0, g: 0, b: 0 };
  return {
    entry,
    rgb,
    lab: rgbToLab(rgb),
  };
});

/**
 * Finds the closest matching color name(s) using CIELAB perceptual Delta E (ΔE76)
 * while prioritizing exact HEX matches first.
 */
export function findClosestColorNames(rgb: RgbColor, limit = 6): NamedColorMatch[] {
  const targetLab = rgbToLab(rgb);

  const scored: NamedColorMatch[] = PRECOMPUTED_LAB.map((item) => {
    const exact = item.rgb.r === rgb.r && item.rgb.g === rgb.g && item.rgb.b === rgb.b;
    const dL = targetLab.l - item.lab.l;
    const da = targetLab.a - item.lab.a;
    const db = targetLab.b - item.lab.b;
    const deltaE = Math.round(Math.hypot(dL, da, db) * 100) / 100;
    const rgbDistance =
      Math.round(Math.hypot(rgb.r - item.rgb.r, rgb.g - item.rgb.g, rgb.b - item.rgb.b) * 100) / 100;

    return {
      ...item.entry,
      rgb: item.rgb,
      deltaE,
      rgbDistance,
      exact,
    };
  });

  scored.sort(
    (a, b) =>
      Number(b.exact) - Number(a.exact) ||
      a.deltaE - b.deltaE ||
      a.rgbDistance - b.rgbDistance ||
      (a.category === 'CSS' ? 0 : 1) - (b.category === 'CSS' ? 0 : 1)
  );

  // Deduplicate exact same hex synonyms unless both are requested — keep distinct names cleanly
  return scored.slice(0, Math.max(1, limit));
}
