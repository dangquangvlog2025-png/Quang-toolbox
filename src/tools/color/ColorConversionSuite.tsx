import { useState } from 'react';
import { RotateCcw, Info } from 'lucide-react';
import {
  CMYK_APPROXIMATION_NOTE,
  cmykToRgb,
  formatCmyk,
  formatHex,
  formatHsl,
  formatHsla,
  formatRgb,
  formatRgba,
  hslToRgb,
  normalizeHue,
  parseCssColor,
  parseHex,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  validateCmyk,
  validateHsl,
  validateRgb,
} from '../../utils/color';
import {
  ColorOutputRow,
  ColorPreviewSwatch,
  ColorValidationError,
} from '../../components/color/ColorSharedUi';

// ============================================================================
// TOOL 3: HEX TO RGB
// ============================================================================

export function HexToRgbTool() {
  const [hexInput, setHexInput] = useState('#1E3A8A');
  const parsed = parseHex(hexInput, { allowAlpha: false });
  const previewHex = parsed.ok ? parsed.hex : '#1E3A8A';

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      <div className="md:col-span-5 space-y-3">
        <ColorPreviewSwatch hex={previewHex} label={parsed.ok ? parsed.hex : 'Invalid HEX'} />
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label="Pick HEX color"
            value={previewHex}
            onChange={(e) => setHexInput(e.target.value.toUpperCase())}
            className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setHexInput('#1E3A8A')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      <div className="md:col-span-7 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="hex-to-rgb-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            HEX Color Code (3-digit or 6-digit)
          </label>
          <input
            id="hex-to-rgb-in"
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            placeholder="#1E3A8A or #F60"
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base text-slate-900 dark:text-slate-100 uppercase"
          />
          <ColorValidationError error={parsed.ok ? null : parsed.error} />
        </div>

        {parsed.ok && (
          <div className="space-y-3">
            <ColorOutputRow label="CSS RGB" value={formatRgb(parsed.rgba)} primaryCopy />
            <ColorOutputRow label="Numeric Channels (R, G, B)" value={`${parsed.rgba.r}, ${parsed.rgba.g}, ${parsed.rgba.b}`} />
            <div className="grid grid-cols-3 gap-3">
              {[
                { name: 'Red (R)', val: parsed.rgba.r },
                { name: 'Green (G)', val: parsed.rgba.g },
                { name: 'Blue (B)', val: parsed.rgba.b },
              ].map((ch) => (
                <div key={ch.name} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                  <div className="text-xs text-slate-500 dark:text-slate-400">{ch.name}</div>
                  <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{ch.val}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 4: HEX TO HSL
// ============================================================================

export function HexToHslTool() {
  const [hexInput, setHexInput] = useState('#0D9488');
  const parsed = parseHex(hexInput, { allowAlpha: false });
  const previewHex = parsed.ok ? parsed.hex : '#0D9488';
  const hsl = parsed.ok ? rgbToHsl(parsed.rgba.r, parsed.rgba.g, parsed.rgba.b) : null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      <div className="md:col-span-5 space-y-3">
        <ColorPreviewSwatch hex={previewHex} label={parsed.ok ? parsed.hex : 'Invalid HEX'} />
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label="Pick HEX color"
            value={previewHex}
            onChange={(e) => setHexInput(e.target.value.toUpperCase())}
            className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setHexInput('#0D9488')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      <div className="md:col-span-7 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="hex-to-hsl-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            HEX Color Code
          </label>
          <input
            id="hex-to-hsl-in"
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            placeholder="#0D9488 or #098"
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base text-slate-900 dark:text-slate-100 uppercase"
          />
          <ColorValidationError error={parsed.ok ? null : parsed.error} />
        </div>

        {hsl && (
          <div className="space-y-3">
            <ColorOutputRow label="CSS HSL" value={formatHsl(hsl)} primaryCopy />
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                <div className="text-xs text-slate-500 dark:text-slate-400">Hue (H)</div>
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{hsl.h}°</div>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                <div className="text-xs text-slate-500 dark:text-slate-400">Saturation (S)</div>
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{hsl.s}%</div>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                <div className="text-xs text-slate-500 dark:text-slate-400">Lightness (L)</div>
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{hsl.l}%</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 5: RGB TO HSL
// ============================================================================

export function RgbToHslTool() {
  const [r, setR] = useState('37');
  const [g, setG] = useState('99');
  const [b, setB] = useState('235');

  const rn = r.trim() === '' ? NaN : Number(r);
  const gn = g.trim() === '' ? NaN : Number(g);
  const bn = b.trim() === '' ? NaN : Number(b);
  const error = validateRgb(rn, gn, bn);
  const hex = error ? '#2563EB' : rgbToHex(rn, gn, bn);
  const hsl = error ? null : rgbToHsl(rn, gn, bn);

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      <div className="md:col-span-5 space-y-3">
        <ColorPreviewSwatch hex={hex} label={hsl ? formatHsl(hsl) : 'Invalid RGB'} />
        <button
          type="button"
          onClick={() => { setR('37'); setG('99'); setB('235'); }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      <div className="md:col-span-7 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'rgb-hsl-r', label: 'Red (0–255)', val: r, set: setR },
            { id: 'rgb-hsl-g', label: 'Green (0–255)', val: g, set: setG },
            { id: 'rgb-hsl-b', label: 'Blue (0–255)', val: b, set: setB },
          ].map((ch) => (
            <div key={ch.id} className="space-y-1">
              <label htmlFor={ch.id} className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {ch.label}
              </label>
              <input
                id={ch.id}
                type="number"
                min={0}
                max={255}
                value={ch.val}
                onChange={(e) => ch.set(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>
          ))}
        </div>

        <ColorValidationError error={error} />

        {hsl && (
          <div className="space-y-3">
            <ColorOutputRow label="CSS HSL" value={formatHsl(hsl)} primaryCopy />
            <ColorOutputRow label="HEX Reference" value={hex} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 6: HSL TO RGB
// ============================================================================

export function HslToRgbTool() {
  const [h, setH] = useState('221');
  const [s, setS] = useState('83');
  const [l, setL] = useState('53');

  const hn = h.trim() === '' ? NaN : Number(h);
  const sn = s.trim() === '' ? NaN : Number(s);
  const ln = l.trim() === '' ? NaN : Number(l);
  const error = validateHsl(hn, sn, ln);
  const rgb = error ? null : hslToRgb(hn, sn, ln);
  const hex = rgb ? rgbToHex(rgb.r, rgb.g, rgb.b) : '#2563EB';

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
      <div className="md:col-span-5 space-y-3">
        <ColorPreviewSwatch hex={hex} label={rgb ? formatRgb(rgb) : 'Invalid HSL'} />
        <button
          type="button"
          onClick={() => { setH('221'); setS('83'); setL('53'); }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      <div className="md:col-span-7 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'hsl-rgb-h', label: `Hue (${error ? '°' : `${normalizeHue(hn)}°`})`, val: h, set: setH, min: -360, max: 720 },
            { id: 'hsl-rgb-s', label: 'Saturation (0–100%)', val: s, set: setS, min: 0, max: 100 },
            { id: 'hsl-rgb-l', label: 'Lightness (0–100%)', val: l, set: setL, min: 0, max: 100 },
          ].map((ch) => (
            <div key={ch.id} className="space-y-1">
              <label htmlFor={ch.id} className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {ch.label}
              </label>
              <input
                id={ch.id}
                type="number"
                min={ch.min}
                max={ch.max}
                value={ch.val}
                onChange={(e) => ch.set(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>
          ))}
        </div>

        <ColorValidationError error={error} />

        {rgb && (
          <div className="space-y-3">
            <ColorOutputRow label="CSS RGB" value={formatRgb(rgb)} primaryCopy />
            <ColorOutputRow label="Numeric Channels (R, G, B)" value={`${rgb.r}, ${rgb.g}, ${rgb.b}`} />
            <ColorOutputRow label="HEX Code" value={hex} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 7: CMYK TO RGB
// ============================================================================

export function CmykToRgbTool() {
  const [c, setC] = useState('78');
  const [m, setM] = useState('58');
  const [y, setY] = useState('0');
  const [k, setK] = useState('46');

  const cn = c.trim() === '' ? NaN : Number(c);
  const mn = m.trim() === '' ? NaN : Number(m);
  const yn = y.trim() === '' ? NaN : Number(y);
  const kn = k.trim() === '' ? NaN : Number(k);
  const error = validateCmyk(cn, mn, yn, kn);
  const rgb = error ? null : cmykToRgb(cn, mn, yn, kn);
  const hex = rgb ? rgbToHex(rgb.r, rgb.g, rgb.b) : '#1E3A8A';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5 space-y-3">
          <ColorPreviewSwatch hex={hex} label={rgb ? formatRgb(rgb) : 'Invalid CMYK'} />
          <button
            type="button"
            onClick={() => { setC('78'); setM('58'); setY('0'); setK('46'); }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        <div className="md:col-span-7 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: 'cmyk-c', label: 'Cyan (C%)', val: c, set: setC },
              { id: 'cmyk-m', label: 'Magenta (M%)', val: m, set: setM },
              { id: 'cmyk-y', label: 'Yellow (Y%)', val: y, set: setY },
              { id: 'cmyk-k', label: 'Black (K%)', val: k, set: setK },
            ].map((ch) => (
              <div key={ch.id} className="space-y-1">
                <label htmlFor={ch.id} className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {ch.label}
                </label>
                <input
                  id={ch.id}
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={ch.val}
                  onChange={(e) => ch.set(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            ))}
          </div>

          <ColorValidationError error={error} />

          {rgb && (
            <div className="space-y-3">
              <ColorOutputRow label="Approximate Screen RGB" value={formatRgb(rgb)} primaryCopy />
              <ColorOutputRow label="HEX Preview Code" value={hex} />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        <Info className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
        <span>{CMYK_APPROXIMATION_NOTE}</span>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 8: RGB TO CMYK
// ============================================================================

export function RgbToCmykTool() {
  const [r, setR] = useState('30');
  const [g, setG] = useState('58');
  const [b, setB] = useState('138');
  const [decimals, setDecimals] = useState<0 | 1 | 2>(0);

  const rn = r.trim() === '' ? NaN : Number(r);
  const gn = g.trim() === '' ? NaN : Number(g);
  const bn = b.trim() === '' ? NaN : Number(b);
  const error = validateRgb(rn, gn, bn);
  const hex = error ? '#1E3A8A' : rgbToHex(rn, gn, bn);
  const cmyk = error ? null : rgbToCmyk(rn, gn, bn, decimals);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5 space-y-3">
          <ColorPreviewSwatch hex={hex} label={cmyk ? formatCmyk(cmyk) : 'Invalid RGB'} />
          <div className="flex items-center gap-2">
            <label htmlFor="cmyk-decimals" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Precision
            </label>
            <select
              id="cmyk-decimals"
              value={decimals}
              onChange={(e) => setDecimals(Number(e.target.value) as 0 | 1 | 2)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
            >
              <option value={0}>Whole numbers (0%)</option>
              <option value={1}>1 decimal (0.1%)</option>
              <option value={2}>2 decimals (0.01%)</option>
            </select>
            <button
              type="button"
              onClick={() => { setR('30'); setG('58'); setB('138'); setDecimals(0); }}
              className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="md:col-span-7 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              { id: 'r2c-r', label: 'Red (0–255)', val: r, set: setR },
              { id: 'r2c-g', label: 'Green (0–255)', val: g, set: setG },
              { id: 'r2c-b', label: 'Blue (0–255)', val: b, set: setB },
            ].map((ch) => (
              <div key={ch.id} className="space-y-1">
                <label htmlFor={ch.id} className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {ch.label}
                </label>
                <input
                  id={ch.id}
                  type="number"
                  min={0}
                  max={255}
                  value={ch.val}
                  onChange={(e) => ch.set(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-base text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            ))}
          </div>

          <ColorValidationError error={error} />

          {cmyk && (
            <div className="space-y-3">
              <ColorOutputRow label="CMYK String" value={formatCmyk(cmyk)} primaryCopy />
              <div className="grid grid-cols-4 gap-2.5">
                {[
                  { name: 'C', val: `${cmyk.c}%` },
                  { name: 'M', val: `${cmyk.m}%` },
                  { name: 'Y', val: `${cmyk.y}%` },
                  { name: 'K', val: `${cmyk.k}%` },
                ].map((item) => (
                  <div key={item.name} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-center">
                    <div className="text-xs text-slate-500">{item.name}</div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{item.val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        <Info className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
        <span>{CMYK_APPROXIMATION_NOTE}</span>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 9: COLOR FORMAT CONVERTER (HEX, RGB, RGBA, HSL, HSLA, CMYK)
// ============================================================================

export function ColorFormatConverterTool() {
  const [rawInput, setRawInput] = useState('#2563EB');
  const [alphaOverride, setAlphaOverride] = useState<number | null>(null);

  const parsed = parseCssColor(rawInput);
  const activeRgba = parsed.ok
    ? { ...parsed.rgba, a: alphaOverride !== null ? alphaOverride : parsed.rgba.a }
    : null;

  const activeHex = activeRgba ? formatHex(activeRgba) : '#2563EB';
  const activeHsl = activeRgba ? rgbToHsl(activeRgba.r, activeRgba.g, activeRgba.b) : null;
  const activeCmyk = activeRgba ? rgbToCmyk(activeRgba.r, activeRgba.g, activeRgba.b, 0) : null;

  const applySample = (sample: string) => {
    setAlphaOverride(null);
    setRawInput(sample);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5 space-y-4">
          <ColorPreviewSwatch
            hex={activeHex}
            alpha={activeRgba ? activeRgba.a : 1}
            label={activeRgba ? activeHex : 'Invalid Input'}
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
              <label htmlFor="fmt-alpha">Alpha Opacity</label>
              <span className="font-mono tabular-nums">
                {activeRgba ? activeRgba.a.toFixed(2) : '1.00'}
              </span>
            </div>
            <input
              id="fmt-alpha"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={activeRgba ? activeRgba.a : 1}
              disabled={!parsed.ok}
              onChange={(e) => setAlphaOverride(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick visual color"
              value={activeHex}
              onChange={(e) => {
                setAlphaOverride(null);
                setRawInput(e.target.value.toUpperCase());
              }}
              className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => applySample('#2563EB')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="md:col-span-7 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="fmt-universal-in" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Enter Any Color Format (HEX, RGB, RGBA, HSL, HSLA, or CMYK)
            </label>
            <input
              id="fmt-universal-in"
              type="text"
              value={rawInput}
              onChange={(e) => {
                setAlphaOverride(null);
                setRawInput(e.target.value);
              }}
              placeholder="#2563EB, rgba(37, 99, 235, 0.8), hsla(221, 83%, 53%, 0.8), cmyk(84%, 58%, 0%, 8%)"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm sm:text-base text-slate-900 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {['#2563EB', 'rgba(13, 148, 136, 0.75)', 'hsl(38, 92%, 50%)', 'cmyk(78%, 58%, 0%, 46%)'].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => applySample(ex)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-mono text-[11px] text-slate-600 dark:text-slate-300 hover:border-blue-400 cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>
            <ColorValidationError error={parsed.ok ? null : parsed.error} />
          </div>

          {activeRgba && activeHsl && activeCmyk && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ColorOutputRow label="HEX" value={formatHex(activeRgba)} primaryCopy />
              <ColorOutputRow label="RGB" value={formatRgb(activeRgba)} />
              <ColorOutputRow label="RGBA" value={formatRgba(activeRgba)} />
              <ColorOutputRow label="HSL" value={formatHsl(activeHsl)} />
              <ColorOutputRow label="HSLA" value={formatHsla({ ...activeHsl, a: activeRgba.a })} />
              <ColorOutputRow label="CMYK (Approx.)" value={formatCmyk(activeCmyk)} />
            </div>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        <Info className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
        <span>{CMYK_APPROXIMATION_NOTE}</span>
      </div>
    </div>
  );
}
