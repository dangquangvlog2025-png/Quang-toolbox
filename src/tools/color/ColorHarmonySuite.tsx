import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import {
  exportPaletteCssVariables,
  exportPaletteJson,
  exportPalettePng,
  formatHsl,
  formatRgb,
  generateHarmonyColors,
  generateRandomHexColor,
  getContrastRatio,
  getRelativeLuminance,
  hslToHex,
  parseHex,
  type HarmonyScheme,
  type PaletteSwatch,
} from '../../utils/color';
import { CopyButton } from '../../components/ui/CopyButton';
import { ColorValidationError } from '../../components/color/ColorSharedUi';

function SwatchCardsGrid({ swatches }: { swatches: PaletteSwatch[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {swatches.map((sw, idx) => {
        const isDark = getRelativeLuminance(sw.rgb) < 0.25;
        return (
          <div
            key={`${sw.hex}-${idx}`}
            className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-950"
          >
            <div
              className="h-28 p-3.5 flex flex-col justify-between"
              style={{ backgroundColor: sw.hex }}
            >
              <span className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {sw.role || `Color ${idx + 1}`}
              </span>
              <span className={`font-mono text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {sw.hex}
              </span>
            </div>
            <div className="p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-xs text-slate-600 dark:text-slate-300 truncate">{formatRgb(sw.rgb)}</div>
                <div className="font-mono text-[11px] text-slate-400 truncate">{formatHsl(sw.hsl)}</div>
              </div>
              <CopyButton text={sw.hex} label="Copy" className="px-2.5 py-1.5 text-xs" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function InteractiveHslWheel({
  swatches,
  onSelectHue,
}: {
  swatches: PaletteSwatch[];
  onSelectHue?: (hueDeg: number) => void;
}) {
  const cx = 110;
  const cy = 110;
  const ringR = 86;

  // Build 36 colored arc segments for crisp vector hue wheel
  const segments = Array.from({ length: 36 }, (_, i) => {
    const startDeg = i * 10 - 90;
    const endDeg = (i + 1) * 10 - 90;
    const r1 = 62;
    const r2 = 96;
    const a1 = (startDeg * Math.PI) / 180;
    const a2 = (endDeg * Math.PI) / 180;
    const x1 = cx + r2 * Math.cos(a1);
    const y1 = cy + r2 * Math.sin(a1);
    const x2 = cx + r2 * Math.cos(a2);
    const y2 = cy + r2 * Math.sin(a2);
    const x3 = cx + r1 * Math.cos(a2);
    const y3 = cy + r1 * Math.sin(a2);
    const x4 = cx + r1 * Math.cos(a1);
    const y4 = cy + r1 * Math.sin(a1);
    const d = `M ${x1} ${y1} A ${r2} ${r2} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${r1} ${r1} 0 0 0 ${x4} ${y4} Z`;
    return { d, fill: `hsl(${i * 10 + 5}, 85%, 52%)`, hue: i * 10 + 5 };
  });

  const handleWheelClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onSelectHue) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width) * 220 - cx;
    const dy = ((e.clientY - rect.top) / rect.height) * 220 - cy;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    onSelectHue(((Math.round(deg) % 360) + 360) % 360);
  };

  return (
    <svg
      viewBox="0 0 220 220"
      onClick={handleWheelClick}
      className={`w-52 h-52 mx-auto select-none ${onSelectHue ? 'cursor-crosshair' : ''}`}
      aria-label="Color Harmony Wheel"
    >
      {segments.map((seg, i) => (
        <path key={i} d={seg.d} fill={seg.fill} />
      ))}
      <circle cx={cx} cy={cy} r={54} fill="transparent" stroke="#cbd5e1" strokeWidth={1} strokeDasharray="3 3" />

      {/* Connect harmony vertices */}
      {swatches.length >= 2 && (
        <polygon
          points={swatches
            .map((sw) => {
              const rad = ((sw.hsl.h - 90) * Math.PI) / 180;
              const radDist = 45 + (sw.hsl.s / 100) * 34;
              return `${cx + radDist * Math.cos(rad)},${cy + radDist * Math.sin(rad)}`;
            })
            .join(' ')}
          fill="none"
          stroke="#0f172a"
          strokeWidth={1.5}
          strokeOpacity={0.55}
        />
      )}

      {swatches.map((sw, idx) => {
        const rad = ((sw.hsl.h - 90) * Math.PI) / 180;
        const radDist = idx === 0 ? ringR - 6 : 45 + (sw.hsl.s / 100) * 34;
        const px = cx + radDist * Math.cos(rad);
        const py = cy + radDist * Math.sin(rad);
        return (
          <g key={`${sw.hex}-${idx}`}>
            <circle
              cx={px}
              cy={py}
              r={idx === 0 ? 9 : 7}
              fill={sw.hex}
              stroke="#ffffff"
              strokeWidth={2.5}
            />
          </g>
        );
      })}
    </svg>
  );
}

// ============================================================================
// TOOL 17: COMPLEMENTARY COLOR GENERATOR
// ============================================================================

export function ComplementaryColorGeneratorTool() {
  const [hexInput, setHexInput] = useState('#2563EB');
  const parsed = parseHex(hexInput, { allowAlpha: false });
  const baseHex = parsed.ok ? parsed.hex : '#2563EB';
  const swatches = generateHarmonyColors(baseHex, 'complementary');
  const contrastRatio = getContrastRatio(swatches[0].rgb, swatches[1].rgb);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5 flex-1 min-w-[220px]">
          <label htmlFor="comp-hex" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Base Color (HEX)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick base color"
              value={baseHex}
              onChange={(e) => setHexInput(e.target.value.toUpperCase())}
              className="w-11 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
            <input
              id="comp-hex"
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setHexInput(generateRandomHexColor())}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> Random Base
        </button>
      </div>

      <ColorValidationError error={parsed.ok ? null : parsed.error} />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-4">
          <InteractiveHslWheel swatches={swatches} />
        </div>
        <div className="md:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {swatches.map((sw, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-950"
              >
                <div className="h-32 p-4 flex flex-col justify-between" style={{ backgroundColor: sw.hex }}>
                  <span className={`text-xs font-medium ${getRelativeLuminance(sw.rgb) < 0.25 ? 'text-slate-200' : 'text-slate-800'}`}>
                    {sw.role}
                  </span>
                  <span className={`font-mono text-xl font-bold ${getRelativeLuminance(sw.rgb) < 0.25 ? 'text-white' : 'text-slate-900'}`}>
                    {sw.hex}
                  </span>
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500">{formatHsl(sw.hsl)}</span>
                  <CopyButton text={sw.hex} label="Copy" className="px-2.5 py-1.5 text-xs" />
                </div>
              </div>
            ))}
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs text-slate-600 dark:text-slate-400">
            Pair contrast ratio between base and opposite color:{' '}
            <strong className="font-mono text-slate-900 dark:text-white">{contrastRatio.toFixed(2)}:1</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 18: ANALOGOUS COLOR GENERATOR
// ============================================================================

export function AnalogousColorGeneratorTool() {
  const [hexInput, setHexInput] = useState('#0D9488');
  const [intervalDeg, setIntervalDeg] = useState(30);
  const parsed = parseHex(hexInput, { allowAlpha: false });
  const baseHex = parsed.ok ? parsed.hex : '#0D9488';
  const swatches = generateHarmonyColors(baseHex, 'analogous', { analogousInterval: intervalDeg });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="ana-hex" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Base Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick analogous base color"
              value={baseHex}
              onChange={(e) => setHexInput(e.target.value.toUpperCase())}
              className="w-11 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
            <input
              id="ana-hex"
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
            />
          </div>
        </div>

        <div className="md:col-span-5 space-y-1.5">
          <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <label htmlFor="ana-step">Hue Interval Step</label>
            <span className="font-mono tabular-nums">±{intervalDeg}°</span>
          </div>
          <input
            id="ana-step"
            type="range"
            min={10}
            max={60}
            step={5}
            value={intervalDeg}
            onChange={(e) => setIntervalDeg(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="md:col-span-2">
          <button
            type="button"
            onClick={() => exportPaletteCssVariables('analogous-colors', swatches.map((s) => s.hex), 'analogous')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSS
          </button>
        </div>
      </div>

      <ColorValidationError error={parsed.ok ? null : parsed.error} />
      <SwatchCardsGrid swatches={swatches} />
    </div>
  );
}

// ============================================================================
// TOOL 19: TRIADIC COLOR GENERATOR
// ============================================================================

export function TriadicColorGeneratorTool() {
  const [hexInput, setHexInput] = useState('#7C3AED');
  const parsed = parseHex(hexInput, { allowAlpha: false });
  const baseHex = parsed.ok ? parsed.hex : '#7C3AED';
  const swatches = generateHarmonyColors(baseHex, 'triadic');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5 flex-1 min-w-[220px]">
          <label htmlFor="tri-hex" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Base Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick triadic base color"
              value={baseHex}
              onChange={(e) => setHexInput(e.target.value.toUpperCase())}
              className="w-11 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
            <input
              id="tri-hex"
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setHexInput(generateRandomHexColor())}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> Random Triad
        </button>
      </div>

      <ColorValidationError error={parsed.ok ? null : parsed.error} />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-4">
          <InteractiveHslWheel swatches={swatches} />
        </div>
        <div className="md:col-span-8">
          <SwatchCardsGrid swatches={swatches} />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 20: COLOR HARMONY GENERATOR (Interactive Color Wheel + All 6 Schemes)
// ============================================================================

const HARMONY_LABELS: Array<{ id: HarmonyScheme; label: string }> = [
  { id: 'complementary', label: 'Complementary' },
  { id: 'split-complementary', label: 'Split-Complementary' },
  { id: 'analogous', label: 'Analogous' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'tetradic', label: 'Tetradic' },
  { id: 'monochromatic', label: 'Monochromatic' },
];

export function ColorHarmonyGeneratorTool() {
  const [hexInput, setHexInput] = useState('#E11D48');
  const [scheme, setScheme] = useState<HarmonyScheme>('split-complementary');

  const parsed = parseHex(hexInput, { allowAlpha: false });
  const baseHex = parsed.ok ? parsed.hex : '#E11D48';
  const swatches = generateHarmonyColors(baseHex, scheme);
  const baseHsl = swatches[0].hsl;

  const handleWheelHue = (hueDeg: number) => {
    const s = baseHsl.s || 75;
    const l = baseHsl.l || 50;
    setHexInput(hslToHex(hueDeg, s, l));
  };

  const hexList = swatches.map((s) => s.hex);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
        {HARMONY_LABELS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setScheme(item.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              scheme === item.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 space-y-3 text-center">
          <InteractiveHslWheel swatches={swatches} onSelectHue={handleWheelHue} />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click anywhere on the color ring to rotate base hue (currently {baseHsl.h}°).
          </p>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick harmony base color"
              value={baseHex}
              onChange={(e) => setHexInput(e.target.value.toUpperCase())}
              className="w-11 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
            />
            <input
              type="text"
              aria-label="Harmony base HEX"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
            />
          </div>
          <ColorValidationError error={parsed.ok ? null : parsed.error} />
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setHexInput(generateRandomHexColor())}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Randomize
            </button>
            <button
              type="button"
              onClick={() => exportPaletteJson(`harmony-${scheme}`, `${scheme} Harmony`, hexList)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
            <button
              type="button"
              onClick={() => exportPaletteCssVariables(`harmony-${scheme}`, hexList, 'harmony')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSS
            </button>
            <button
              type="button"
              onClick={() => exportPalettePng(`harmony-${scheme}`, `${scheme} Harmony`, hexList)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> PNG
            </button>
          </div>
        </div>

        <div className="lg:col-span-8">
          <SwatchCardsGrid swatches={swatches} />
        </div>
      </div>
    </div>
  );
}
