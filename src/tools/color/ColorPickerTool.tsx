import { useState, useEffect } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { ColorValidationError } from '../../components/color/ColorSharedUi';
import {
  exportPaletteCssVariables,
  exportPaletteJson,
  exportPalettePng,
  formatCmyk,
  formatHsl,
  formatRgb,
  getSavedSwatches,
  parseHex,
  rgbToCmyk,
  rgbToHsl,
  setSavedSwatches,
} from '../../utils/color';

export default function ColorPickerTool() {
  const [hex, setHex] = useState('#1E3A8A');
  const [hexInput, setHexInput] = useState('#1E3A8A');
  const [palette, setPalette] = useState<string[]>(() => getSavedSwatches());

  useEffect(() => {
    setSavedSwatches(palette);
  }, [palette]);

  const parsed = parseHex(hexInput, { allowAlpha: false });
  const activeHex = parsed.ok ? parsed.hex : hex;
  const rgb = parsed.ok ? { r: parsed.rgba.r, g: parsed.rgba.g, b: parsed.rgba.b } : { r: 30, g: 58, b: 138 };
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const cmyk = rgbToCmyk(rgb.r, rgb.g, rgb.b);

  const hexStr = activeHex.toUpperCase();
  const rgbStr = formatRgb(rgb);
  const hslStr = formatHsl(hsl);
  const cmykStr = formatCmyk(cmyk);

  const handlePickerChange = (nextHex: string) => {
    const upper = nextHex.toUpperCase();
    setHex(upper);
    setHexInput(upper);
  };

  const handleTextChange = (val: string) => {
    setHexInput(val);
    const check = parseHex(val, { allowAlpha: false });
    if (check.ok) {
      setHex(check.hex);
    }
  };

  const saveColor = () => {
    if (!palette.includes(activeHex)) {
      setPalette((prev) => [activeHex, ...prev].slice(0, 32));
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5 space-y-3">
          <div
            className="w-full h-44 rounded-xl border border-slate-200 dark:border-slate-700 shadow-inner"
            style={{ backgroundColor: activeHex }}
          />
          <div className="flex items-center gap-2.5">
            <input
              type="color"
              aria-label="Pick a color"
              value={activeHex}
              onChange={(e) => handlePickerChange(e.target.value)}
              className="w-12 h-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
            />
            <input
              type="text"
              aria-label="HEX color code"
              value={hexInput}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder="#1E3A8A"
              className="w-32 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={saveColor}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer hover:bg-slate-800 dark:hover:bg-blue-500"
            >
              <Plus className="w-4 h-4" /> Save
            </button>
          </div>
          {!parsed.ok && <ColorValidationError error={parsed.error} />}
        </div>

        <div className="md:col-span-7 space-y-3">
          {[
            { label: 'HEX', value: hexStr },
            { label: 'RGB', value: rgbStr },
            { label: 'HSL', value: hslStr },
            { label: 'CMYK (Approx.)', value: cmykStr },
          ].map((row) => (
            <div
              key={row.label}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{row.label}</div>
                <div className="font-mono text-base sm:text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  {row.value}
                </div>
              </div>
              <CopyButton text={row.value} />
            </div>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Saved Palette ({palette.length})
          </h3>
          {palette.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportPaletteJson('saved-swatches', 'Saved Swatches', palette)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3 h-3" /> JSON
              </button>
              <button
                type="button"
                onClick={() => exportPaletteCssVariables('saved-swatches', palette)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3 h-3" /> CSS
              </button>
              <button
                type="button"
                onClick={() => exportPalettePng('saved-swatches', 'Saved Swatches', palette)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3 h-3" /> PNG
              </button>
              <button
                type="button"
                onClick={() => setPalette([])}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 cursor-pointer ml-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
          )}
        </div>
        {palette.length === 0 ? (
          <p className="text-sm text-slate-400">No saved swatches yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {palette.map((c) => (
              <div
                key={c}
                className="group rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-950"
              >
                <button
                  type="button"
                  onClick={() => handlePickerChange(c)}
                  className="w-full h-14 cursor-pointer block"
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
                <div className="px-2 py-1.5 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-700 dark:text-slate-300 uppercase">{c}</span>
                  <button
                    type="button"
                    onClick={() => setPalette((prev) => prev.filter((x) => x !== c))}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label={`Remove ${c}`}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
