import { downloadBlob, downloadTextFile, cryptoRandomInt } from '../browser';
import { getRelativeLuminance } from './colorScience';
import { hexToRgb, normalizeHex } from './colorConversions';
import type { SavedPalette } from './colorTypes';

export const LEGACY_PALETTE_KEY = 'qt-color-palette';
export const NAMED_PALETTES_KEY = 'qt-color-palettes-v2';
export const MAX_PALETTE_IMPORT_BYTES = 256 * 1024; // 256 KB strict limit

export function getSavedSwatches(): string[] {
  if (typeof localStorage === 'undefined') return ['#0f172a', '#1e3a8a', '#2563eb', '#0d9488', '#d97706'];
  try {
    const raw = localStorage.getItem(LEGACY_PALETTE_KEY);
    if (!raw) return ['#0f172a', '#1e3a8a', '#2563eb', '#0d9488', '#d97706'];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x) => (typeof x === 'string' ? normalizeHex(x) : null))
      .filter((x): x is string => x !== null);
  } catch {
    return [];
  }
}

export function setSavedSwatches(colors: string[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const clean = colors
      .map((c) => normalizeHex(c))
      .filter((x): x is string => x !== null)
      .slice(0, 32);
    localStorage.setItem(LEGACY_PALETTE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getNamedPalettes(): SavedPalette[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(NAMED_PALETTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSavedPalette);
  } catch {
    return [];
  }
}

export function saveNamedPalettes(palettes: SavedPalette[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(NAMED_PALETTES_KEY, JSON.stringify(palettes.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

function isValidSavedPalette(item: unknown): item is SavedPalette {
  if (!item || typeof item !== 'object') return false;
  const p = item as Record<string, unknown>;
  if (typeof p.id !== 'string' || typeof p.name !== 'string' || !Array.isArray(p.colors)) return false;
  if (p.colors.length === 0 || p.colors.length > 64) return false;
  return p.colors.every((c) => typeof c === 'string' && normalizeHex(c) !== null);
}

export function createSavedPalette(name: string, colors: string[]): SavedPalette {
  const cleanName = String(name || '').trim().slice(0, 80) || 'Untitled Palette';
  const cleanColors = Array.from(
    new Set(colors.map((c) => normalizeHex(c)).filter((c): c is string => c !== null))
  ).slice(0, 64);
  const now = new Date().toISOString();
  const id = `pal_${Date.now().toString(36)}_${cryptoRandomInt(100000).toString(36)}`;
  return {
    id,
    name: cleanName,
    colors: cleanColors,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Validates imported JSON palette payload strictly before saving or rendering.
 * Accepts either:
 * - { name, colors: string[] }
 * - { palettes: Array<{ name, colors }> }
 * - Array<string> (flat list of HEX strings)
 * - Array<{ name, colors }>
 */
export function parseImportedPaletteJson(
  rawJson: string
): { ok: true; palettes: SavedPalette[] } | { ok: false; error: string } {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return { ok: false, error: 'JSON file is empty.' };
  }
  if (new Blob([rawJson]).size > MAX_PALETTE_IMPORT_BYTES) {
    return { ok: false, error: 'Palette JSON exceeds the 256 KB safety limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Please check your file formatting.' };
  }

  const out: SavedPalette[] = [];
  const pushValid = (name: string, rawColors: unknown[]) => {
    const normalized = rawColors
      .map((c) => (typeof c === 'string' ? normalizeHex(c) : null))
      .filter((c): c is string => c !== null);
    if (normalized.length > 0) {
      out.push(createSavedPalette(name, normalized));
    }
  };

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      return { ok: false, error: 'Imported JSON array is empty.' };
    }
    if (parsed.every((item) => typeof item === 'string')) {
      pushValid('Imported Palette', parsed);
    } else {
      for (const item of parsed) {
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          if (Array.isArray(obj.colors)) {
            pushValid(typeof obj.name === 'string' ? obj.name : 'Imported Palette', obj.colors);
          }
        }
      }
    }
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.colors)) {
      pushValid(typeof obj.name === 'string' ? obj.name : 'Imported Palette', obj.colors);
    } else if (Array.isArray(obj.palettes)) {
      for (const item of obj.palettes) {
        if (item && typeof item === 'object') {
          const p = item as Record<string, unknown>;
          if (Array.isArray(p.colors)) {
            pushValid(typeof p.name === 'string' ? p.name : 'Imported Palette', p.colors);
          }
        }
      }
    }
  }

  if (out.length === 0) {
    return {
      ok: false,
      error: 'No valid HEX colors found. Expected { "name": "Brand", "colors": ["#1E3A8A", "#2563EB"] } or ["#1E3A8A"].',
    };
  }

  return { ok: true, palettes: out };
}

export function buildPaletteCssVariables(colors: string[], prefix = 'color'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'color';
  const lines = colors
    .map((c) => normalizeHex(c))
    .filter((c): c is string => c !== null)
    .map((hex, i) => `  --${safePrefix}-${i + 1}: ${hex};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function buildPaletteJsonPayload(name: string, colors: string[]): string {
  const clean = colors.map((c) => normalizeHex(c)).filter((c): c is string => c !== null);
  return JSON.stringify(
    {
      name: name || 'QUANG TOOLBOX Palette',
      exportedAt: new Date().toISOString(),
      colors: clean,
    },
    null,
    2
  );
}

export function exportPaletteJson(filename: string, name: string, colors: string[]): void {
  downloadTextFile(filename.endsWith('.json') ? filename : `${filename}.json`, buildPaletteJsonPayload(name, colors), 'application/json;charset=utf-8');
}

export function exportPaletteCssVariables(filename: string, colors: string[], prefix = 'color'): void {
  downloadTextFile(filename.endsWith('.css') ? filename : `${filename}.css`, buildPaletteCssVariables(colors, prefix), 'text/css;charset=utf-8');
}

export function exportPalettePng(filename: string, title: string, colors: string[]): void {
  const clean = colors.map((c) => normalizeHex(c)).filter((c): c is string => c !== null);
  if (clean.length === 0) return;

  const width = Math.max(800, clean.length * 160);
  const height = 420;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(title || 'Color Palette', 32, 48);

  const pad = 32;
  const topY = 76;
  const swatchH = 270;
  const swatchW = (width - pad * 2) / clean.length;

  clean.forEach((hex, idx) => {
    const x = pad + idx * swatchW;
    ctx.fillStyle = hex;
    ctx.fillRect(x, topY, swatchW, swatchH);

    const rgb = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
    const isDark = getRelativeLuminance(rgb) < 0.25;
    ctx.fillStyle = isDark ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(hex, x + swatchW / 2, topY + swatchH - 22);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = '12px monospace';
    ctx.fillText(`rgb(${rgb.r},${rgb.g},${rgb.b})`, x + 6, topY + swatchH + 26);
  });

  canvas.toBlob((blob) => {
    if (blob) downloadBlob(filename.endsWith('.png') ? filename : `${filename}.png`, blob);
  }, 'image/png');
}
