import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Eye,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  Unlock,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  COLOR_NAME_DATABASE,
  buildPaletteCssVariables,
  evaluateWcagContrast,
  exportPaletteCssVariables,
  exportPaletteJson,
  exportPalettePng,
  findClosestColorNames,
  formatHsl,
  formatRgb,
  generateRandomColorBatch,
  hexToRgb,
  parseCssColor,
  parseHex,
  rgbToHex,
  rgbToHsl,
  simulateColorBlindness,
  simulatePixelsColorBlindness,
  suggestAccessibleForeground,
  type ColorBlindnessType,
} from '../../utils/color';
import { CopyButton } from '../../components/ui/CopyButton';
import {
  ColorValidationError,
  PassFailBadge,
} from '../../components/color/ColorSharedUi';
import { downloadBlob } from '../../utils/browser';

// ============================================================================
// TOOL 21: CONTRAST CHECKER
// ============================================================================

export function ContrastCheckerTool() {
  const [fgInput, setFgInput] = useState('#0F172A');
  const [bgInput, setBgInput] = useState('#FFFFFF');
  const [fgAlpha, setFgAlpha] = useState(1);

  const fgParsed = parseCssColor(fgInput);
  const bgParsed = parseHex(bgInput, { allowAlpha: false });

  const fgRgb = fgParsed.ok ? fgParsed.rgba : { r: 15, g: 23, b: 42, a: fgAlpha };
  const effectiveAlpha = fgParsed.ok && (fgParsed.detectedFormat === 'rgba' || fgParsed.detectedFormat === 'hsla' || fgParsed.detectedFormat === 'hexa')
    ? fgParsed.rgba.a
    : fgAlpha;
  const fgHex = fgParsed.ok ? fgParsed.hex : '#0F172A';
  const bgRgb = bgParsed.ok ? { r: bgParsed.rgba.r, g: bgParsed.rgba.g, b: bgParsed.rgba.b } : { r: 255, g: 255, b: 255 };
  const bgHex = bgParsed.ok ? bgParsed.hex : '#FFFFFF';

  const result = evaluateWcagContrast(
    { r: fgRgb.r, g: fgRgb.g, b: fgRgb.b, a: effectiveAlpha },
    bgRgb
  );
  const suggestedHex = !result.aaNormal
    ? suggestAccessibleForeground({ r: fgRgb.r, g: fgRgb.g, b: fgRgb.b }, bgRgb, 4.5)
    : null;

  const swapColors = () => {
    setFgInput(bgHex);
    setBgInput(fgHex);
    setFgAlpha(1);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 space-y-3">
            <label htmlFor="contrast-fg" className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Foreground / Text Color (HEX, RGB, RGBA, HSL)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick foreground color"
                value={fgHex}
                onChange={(e) => setFgInput(e.target.value.toUpperCase())}
                className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
              />
              <input
                id="contrast-fg"
                type="text"
                value={fgInput}
                onChange={(e) => setFgInput(e.target.value)}
                placeholder="#0F172A or rgba(15, 23, 42, 0.85)"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                <span>Foreground Opacity</span>
                <span className="font-mono tabular-nums">{Math.round(effectiveAlpha * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                aria-label="Foreground opacity"
                value={effectiveAlpha}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setFgAlpha(next);
                  setFgInput(fgHex);
                }}
                className="w-full accent-slate-900 dark:accent-blue-500 cursor-pointer"
              />
            </div>
            {!fgParsed.ok && <ColorValidationError error={fgParsed.error} />}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={swapColors}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Swap Foreground & Background
            </button>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 space-y-3">
            <label htmlFor="contrast-bg" className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Background Color (Opaque HEX)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick background color"
                value={bgHex}
                onChange={(e) => setBgInput(e.target.value.toUpperCase())}
                className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
              />
              <input
                id="contrast-bg"
                type="text"
                value={bgInput}
                onChange={(e) => setBgInput(e.target.value)}
                placeholder="#FFFFFF"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>
            {!bgParsed.ok && <ColorValidationError error={bgParsed.error} />}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Contrast Ratio</div>
                <div className="text-4xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {result.ratioLabel}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500 dark:text-slate-400">WCAG Rating</div>
                <div
                  className={`text-lg font-bold ${
                    result.aaaNormal
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : result.aaNormal
                      ? 'text-blue-700 dark:text-blue-400'
                      : result.aaLarge
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {result.grade}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <PassFailBadge pass={result.aaNormal} label="AA Normal" />
              <PassFailBadge pass={result.aaLarge} label="AA Large" />
              <PassFailBadge pass={result.aaaNormal} label="AAA Normal" />
              <PassFailBadge pass={result.aaaLarge} label="AAA Large" />
            </div>

            {suggestedHex && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs">
                <div className="text-amber-900 dark:text-amber-200">
                  Fails WCAG AA normal text (needs 4.50:1). Nearest compliant shade:{' '}
                  <span className="font-mono font-bold">{suggestedHex}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFgInput(suggestedHex);
                    setFgAlpha(1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 dark:bg-blue-600 text-white font-medium cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" /> Apply {suggestedHex}
                </button>
              </div>
            )}
          </div>

          {/* Live Text & UI Component Preview */}
          <div
            className="p-6 rounded-xl border border-slate-200 dark:border-slate-700 space-y-4 transition-colors"
            style={{ backgroundColor: bgHex }}
          >
            <div
              style={{
                color: `rgba(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b}, ${effectiveAlpha})`,
              }}
              className="space-y-2"
            >
              <div className="text-2xl font-bold">
                Large Heading Preview (24px Bold)
              </div>
              <p className="text-base leading-relaxed">
                Normal body copy (16px regular). Good contrast helps readers scan forms, articles, and interfaces effortlessly across screens and lighting conditions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <span
                className="px-4 py-2 rounded-lg text-sm font-semibold border"
                style={{
                  color: `rgba(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b}, ${effectiveAlpha})`,
                  borderColor: `rgba(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b}, ${effectiveAlpha})`,
                }}
              >
                Outlined Button
              </span>
              <span
                className="px-4 py-2 rounded-lg text-sm font-semibold"
                style={{
                  backgroundColor: `rgba(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b}, ${effectiveAlpha})`,
                  color: bgHex,
                }}
              >
                Filled Action Button
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 22: WCAG COLOR CONTRAST CHECKER
// ============================================================================

export function WcagColorContrastCheckerTool() {
  const [fgInput, setFgInput] = useState('#1E3A8A');
  const [bgInput, setBgInput] = useState('#F8FAFC');

  const fgParsed = parseHex(fgInput, { allowAlpha: false });
  const bgParsed = parseHex(bgInput, { allowAlpha: false });

  const fgHex = fgParsed.ok ? fgParsed.hex : '#1E3A8A';
  const bgHex = bgParsed.ok ? bgParsed.hex : '#F8FAFC';

  const fgRgb = fgParsed.ok ? { r: fgParsed.rgba.r, g: fgParsed.rgba.g, b: fgParsed.rgba.b } : { r: 30, g: 58, b: 138 };
  const bgRgb = bgParsed.ok ? { r: bgParsed.rgba.r, g: bgParsed.rgba.g, b: bgParsed.rgba.b } : { r: 248, g: 250, b: 252 };

  const evalResult = evaluateWcagContrast(fgRgb, bgRgb);
  const aaSuggestion = !evalResult.aaNormal ? suggestAccessibleForeground(fgRgb, bgRgb, 4.5) : null;
  const aaaSuggestion = !evalResult.aaaNormal ? suggestAccessibleForeground(fgRgb, bgRgb, 7.0) : null;

  const matrixRows = [
    {
      criterion: 'WCAG 1.4.3 Contrast (Minimum) — Normal Text',
      level: 'AA',
      threshold: '4.50 : 1',
      pass: evalResult.aaNormal,
      detail: 'Body copy under 18pt (24px) regular or 14pt (18.67px) bold.',
    },
    {
      criterion: 'WCAG 1.4.3 Contrast (Minimum) — Large Text',
      level: 'AA',
      threshold: '3.00 : 1',
      pass: evalResult.aaLarge,
      detail: 'Headings >= 18pt (24px) regular or >= 14pt (18.67px) bold.',
    },
    {
      criterion: 'WCAG 1.4.11 Non-text Contrast — UI & Graphics',
      level: 'AA',
      threshold: '3.00 : 1',
      pass: evalResult.aaUi,
      detail: 'Input borders, active toggles, focus indicators, and chart icons.',
    },
    {
      criterion: 'WCAG 1.4.6 Contrast (Enhanced) — Normal Text',
      level: 'AAA',
      threshold: '7.00 : 1',
      pass: evalResult.aaaNormal,
      detail: 'Stricter threshold for long-form reading and high-accessibility portals.',
    },
    {
      criterion: 'WCAG 1.4.6 Contrast (Enhanced) — Large Text',
      level: 'AAA',
      threshold: '4.50 : 1',
      pass: evalResult.aaaLarge,
      detail: 'Enhanced threshold for large headings and display typography.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-5">
          <label htmlFor="wcag-fg" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Foreground HEX Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick foreground color"
              value={fgHex}
              onChange={(e) => setFgInput(e.target.value.toUpperCase())}
              className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
            />
            <input
              id="wcag-fg"
              type="text"
              value={fgInput}
              onChange={(e) => setFgInput(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
          {!fgParsed.ok && <div className="mt-2"><ColorValidationError error={fgParsed.error} /></div>}
        </div>

        <div className="md:col-span-2 flex justify-center">
          <button
            type="button"
            onClick={() => {
              setFgInput(bgHex);
              setBgInput(fgHex);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Swap
          </button>
        </div>

        <div className="md:col-span-5">
          <label htmlFor="wcag-bg" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Background HEX Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick background color"
              value={bgHex}
              onChange={(e) => setBgInput(e.target.value.toUpperCase())}
              className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
            />
            <input
              id="wcag-bg"
              type="text"
              value={bgInput}
              onChange={(e) => setBgInput(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
          {!bgParsed.ok && <div className="mt-2"><ColorValidationError error={bgParsed.error} /></div>}
        </div>
      </div>

      {/* Summary KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400">Measured Contrast</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
            {evalResult.ratioLabel}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400">Overall Grade</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            {evalResult.grade}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400">FG Relative Luminance (L1)</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {evalResult.foregroundLuminance.toFixed(4)}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <div className="text-xs text-slate-500 dark:text-slate-400">BG Relative Luminance (L2)</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {evalResult.backgroundLuminance.toFixed(4)}
          </div>
        </div>
      </div>

      {/* Remediation Suggestions */}
      {(aaSuggestion || aaaSuggestion) && (
        <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Quick Accessible Foreground Fix:
          </span>
          {aaSuggestion && (
            <button
              type="button"
              onClick={() => setFgInput(aaSuggestion)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="w-3 h-3 rounded-sm border border-slate-300" style={{ backgroundColor: aaSuggestion }} />
              AA (&ge;4.5:1): {aaSuggestion}
            </button>
          )}
          {aaaSuggestion && (
            <button
              type="button"
              onClick={() => setFgInput(aaaSuggestion)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="w-3 h-3 rounded-sm border border-slate-300" style={{ backgroundColor: aaaSuggestion }} />
              AAA (&ge;7.0:1): {aaaSuggestion}
            </button>
          )}
        </div>
      )}

      {/* Compliance Matrix */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-950 text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">WCAG 2.1 Success Criterion</th>
              <th className="px-4 py-3">Level</th>
              <th className="px-4 py-3">Required</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
            {matrixRows.map((row) => (
              <tr key={row.criterion}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900 dark:text-white">{row.criterion}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{row.detail}</div>
                </td>
                <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {row.level}
                </td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                  {row.threshold}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`font-mono text-xs font-bold ${
                      row.pass ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {row.pass ? 'PASS' : 'FAIL'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Live Specimen */}
      <div
        className="p-6 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2"
        style={{ backgroundColor: bgHex, color: fgHex }}
      >
        <div className="text-2xl font-bold">WCAG Large Display Specimen (24px Bold)</div>
        <div className="text-base">
          WCAG Normal Text Specimen (16px Regular). Contrast is calculated from W3C relative luminance: (L1 + 0.05) / (L2 + 0.05).
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 23: COLOR BLINDNESS SIMULATOR
// ============================================================================

const CVD_MODES: Array<{ id: ColorBlindnessType; label: string; description: string }> = [
  { id: 'normal', label: 'Normal Vision', description: 'Unfiltered trichromatic sRGB vision.' },
  { id: 'protanopia', label: 'Protanopia', description: 'Red-blind (missing L-cones; reds darken and shift toward olive/gold).' },
  { id: 'deuteranopia', label: 'Deuteranopia', description: 'Green-blind (missing M-cones; greens and reds converge toward warm ochre).' },
  { id: 'tritanopia', label: 'Tritanopia', description: 'Blue-yellow blind (missing S-cones; blues shift teal, yellows shift rose/neutral).' },
  { id: 'achromatopsia', label: 'Achromatopsia', description: 'Complete color deficiency (perceived solely as grayscale luminance).' },
];

export function ColorBlindnessSimulatorTool() {
  const [selectedType, setSelectedType] = useState<ColorBlindnessType>('deuteranopia');
  const [paletteHexes, setPaletteHexes] = useState<string[]>(['#EF4444', '#F59E0B', '#10B981', '#2563EB', '#7C3AED']);
  const [singleHex, setSingleHex] = useState('#2563EB');
  const [imageName, setImageName] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [hasImage, setHasImage] = useState(false);

  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const simCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageBufferRef = useRef<{ width: number; height: number; data: Uint8ClampedArray } | null>(null);

  const renderCanvases = (type: ColorBlindnessType) => {
    const buf = imageBufferRef.current;
    const orig = origCanvasRef.current;
    const sim = simCanvasRef.current;
    if (!buf || !orig || !sim) return;

    orig.width = buf.width;
    orig.height = buf.height;
    sim.width = buf.width;
    sim.height = buf.height;

    const oCtx = orig.getContext('2d');
    const sCtx = sim.getContext('2d');
    if (!oCtx || !sCtx) return;

    const origImg = new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height);
    oCtx.putImageData(origImg, 0, 0);

    const outArr = new Uint8ClampedArray(buf.data.length);
    simulatePixelsColorBlindness(buf.data, outArr, type);
    const simImg = new ImageData(outArr, buf.width, buf.height);
    sCtx.putImageData(simImg, 0, 0);
  };

  useEffect(() => {
    if (hasImage) {
      renderCanvases(selectedType);
    }
  }, [selectedType, hasImage]);

  const loadSampleChart = () => {
    setImageError(null);
    setImageName('sample-ui-metrics-card.png');
    const w = 480;
    const h = 260;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Quarterly Status & Alert Palette', 20, 34);

    const bars = [
      { label: 'Critical', color: '#EF4444', val: 165 },
      { label: 'Warning', color: '#F59E0B', val: 115 },
      { label: 'Healthy', color: '#10B981', val: 210 },
      { label: 'Info', color: '#2563EB', val: 145 },
      { label: 'Accent', color: '#7C3AED', val: 95 },
    ];
    bars.forEach((b, i) => {
      const y = 56 + i * 38;
      ctx.fillStyle = '#334155';
      ctx.font = '12px sans-serif';
      ctx.fillText(b.label, 20, y + 18);
      ctx.fillStyle = b.color;
      ctx.fillRect(90, y, b.val * 1.6, 24);
    });

    const imgData = ctx.getImageData(0, 0, w, h);
    imageBufferRef.current = { width: w, height: h, data: new Uint8ClampedArray(imgData.data) };
    setHasImage(true);
    setTimeout(() => renderCanvases(selectedType), 0);
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    if (file.size > 15 * 1024 * 1024) {
      setImageError('Image exceeds 15 MB limit.');
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setImageError('Please upload a PNG, JPG, JPEG, or WebP image.');
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not decode image'));
        img.src = url;
      });
      const scale = Math.min(1, 720 / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      imageBufferRef.current = { width: w, height: h, data: new Uint8ClampedArray(data) };
      setImageName(file.name);
      setHasImage(true);
      setTimeout(() => renderCanvases(selectedType), 0);
    } catch {
      setImageError('Unable to decode uploaded image.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const addSingleColor = () => {
    const p = parseHex(singleHex, { allowAlpha: false });
    if (p.ok && !paletteHexes.includes(p.hex) && paletteHexes.length < 10) {
      setPaletteHexes((prev) => [...prev, p.hex]);
    }
  };

  const downloadSimulatedImage = () => {
    const sim = simCanvasRef.current;
    if (!sim) return;
    sim.toBlob((blob) => {
      if (blob) downloadBlob(`cvd-${selectedType}-${imageName || 'preview.png'}`, blob);
    }, 'image/png');
  };

  const activeModeMeta = CVD_MODES.find((m) => m.id === selectedType)!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
        {CVD_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setSelectedType(m.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              selectedType === m.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-300">
        <strong className="text-slate-900 dark:text-white">{activeModeMeta.label}:</strong>{' '}
        {activeModeMeta.description} Simulation uses linear sRGB cone-deficiency matrices for design accessibility testing (not a clinical diagnostic tool).
      </p>

      {/* Palette Swatch Comparison */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            Palette Comparison (Original vs. {activeModeMeta.label})
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick swatch to add"
              value={parseHex(singleHex, { allowAlpha: false }).ok ? singleHex : '#2563EB'}
              onChange={(e) => setSingleHex(e.target.value.toUpperCase())}
              className="w-9 h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
            <button
              type="button"
              onClick={addSingleColor}
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              Add Swatch
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {paletteHexes.map((hex, idx) => {
            const rgb = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
            const simRgb = simulateColorBlindness(rgb, selectedType);
            const simHex = rgbToHex(simRgb.r, simRgb.g, simRgb.b);
            return (
              <div
                key={`${hex}-${idx}`}
                className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900"
              >
                <div className="grid grid-cols-2 h-16">
                  <div style={{ backgroundColor: hex }} title={`Original ${hex}`} />
                  <div style={{ backgroundColor: simHex }} title={`Simulated ${simHex}`} />
                </div>
                <div className="p-2 text-[11px] font-mono space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Orig:</span>
                    <span className="text-slate-900 dark:text-white">{hex}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Sim:</span>
                    <span className="text-slate-900 dark:text-white">{simHex}</span>
                  </div>
                  {paletteHexes.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPaletteHexes((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-600 hover:underline text-[10px] cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Local Image Simulation */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer hover:bg-slate-800 dark:hover:bg-blue-500">
            <Upload className="w-3.5 h-3.5" />
            Upload Image (PNG/JPG/WebP)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleImageUpload(e.target.files?.[0])}
            />
          </label>
          <button
            type="button"
            onClick={loadSampleChart}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" /> Load Sample UI Chart
          </button>
          {hasImage && (
            <button
              type="button"
              onClick={downloadSimulatedImage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Simulated PNG
            </button>
          )}
        </div>

        <ColorValidationError error={imageError} />

        {hasImage && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-900 space-y-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Original Image {imageName ? `(${imageName})` : ''}
              </div>
              <canvas ref={origCanvasRef} className="w-full h-auto rounded-lg border border-slate-100 dark:border-slate-800" />
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-900 space-y-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Simulated ({activeModeMeta.label})
              </div>
              <canvas ref={simCanvasRef} className="w-full h-auto rounded-lg border border-slate-100 dark:border-slate-800" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 24: COLOR NAME FINDER
// ============================================================================

export function ColorNameFinderTool() {
  const [colorInput, setColorInput] = useState('#663399');
  const [filterQuery, setFilterQuery] = useState('');

  const parsed = parseCssColor(colorInput);
  const safeRgb = parsed.ok
    ? { r: parsed.rgba.r, g: parsed.rgba.g, b: parsed.rgba.b }
    : { r: 102, g: 51, b: 153 };
  const safeHex = parsed.ok ? parsed.hex : '#663399';
  const hsl = rgbToHsl(safeRgb.r, safeRgb.g, safeRgb.b);

  const matches = useMemo(() => findClosestColorNames(safeRgb, 8), [safeRgb.r, safeRgb.g, safeRgb.b]);
  const best = matches[0];

  const directoryRows = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return COLOR_NAME_DATABASE.slice(0, 24);
    return COLOR_NAME_DATABASE.filter(
      (entry) => entry.name.toLowerCase().includes(q) || entry.hex.toLowerCase().includes(q)
    ).slice(0, 48);
  }, [filterQuery]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          <label htmlFor="name-finder-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Enter HEX, RGB, or HSL Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick color to identify"
              value={safeHex}
              onChange={(e) => setColorInput(e.target.value.toUpperCase())}
              className="w-12 h-11 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
            />
            <input
              id="name-finder-input"
              type="text"
              value={colorInput}
              onChange={(e) => setColorInput(e.target.value)}
              placeholder="#663399 or rgb(102, 51, 153)"
              className="flex-1 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono text-slate-900 dark:text-white"
            />
          </div>
          {!parsed.ok && <ColorValidationError error={parsed.error} />}

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
            <div className="h-32" style={{ backgroundColor: safeHex }} />
            <div className="p-4 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Your Input</div>
              <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                {safeHex} · {formatRgb(safeRgb)}
              </div>
              <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {formatHsl(hsl)}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {best && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {best.exact ? 'Exact Named Match' : 'Closest Perceptual Match (CIELAB ΔE76)'}
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {best.name}
                  </div>
                </div>
                <CopyButton text={best.name} variant="primary" />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="h-14" style={{ backgroundColor: safeHex }} />
                  <div className="px-2.5 py-1.5 text-[11px] font-mono bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                    Input: {safeHex}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="h-14" style={{ backgroundColor: best.hex }} />
                  <div className="px-2.5 py-1.5 text-[11px] font-mono bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
                    Match: {best.hex} (ΔE {best.deltaE})
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-2">
              Nearest Alternative Names
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {matches.slice(1, 7).map((m) => (
                <button
                  key={`${m.name}-${m.hex}`}
                  type="button"
                  onClick={() => setColorInput(m.hex)}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 shrink-0"
                      style={{ backgroundColor: m.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {m.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {m.hex} · ΔE {m.deltaE}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Searchable Color Directory */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            CSS & Curated Design Color Directory ({COLOR_NAME_DATABASE.length} names)
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search name or #HEX..."
              aria-label="Search named colors"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {directoryRows.map((entry) => (
            <button
              key={`${entry.category}-${entry.name}`}
              type="button"
              onClick={() => setColorInput(entry.hex)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 text-left hover:border-slate-400 cursor-pointer"
            >
              <div className="h-10" style={{ backgroundColor: entry.hex }} />
              <div className="p-2">
                <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                  {entry.name}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {entry.hex}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 25: RANDOM COLOR GENERATOR
// ============================================================================

type RandomMood = 'any' | 'pastel' | 'vibrant' | 'deep';

const MOOD_RANGES: Record<
  RandomMood,
  { saturationRange?: [number, number]; lightnessRange?: [number, number] }
> = {
  any: {},
  pastel: { saturationRange: [45, 78], lightnessRange: [74, 88] },
  vibrant: { saturationRange: [75, 98], lightnessRange: [45, 62] },
  deep: { saturationRange: [45, 85], lightnessRange: [18, 36] },
};

export function RandomColorGeneratorTool() {
  const [count, setCount] = useState<number>(5);
  const [mood, setMood] = useState<RandomMood>('any');
  const [locked, setLocked] = useState<boolean[]>([false, false, false, false, false]);
  const [colors, setColors] = useState<string[]>(() =>
    generateRandomColorBatch(5, [])
  );

  const regenerate = (nextCount = count, nextMood = mood, nextLocked = locked) => {
    const lockedValues = Array.from({ length: nextCount }, (_, i) =>
      nextLocked[i] ? colors[i] || null : null
    );
    const updated = generateRandomColorBatch(nextCount, lockedValues, MOOD_RANGES[nextMood]);
    setColors(updated);
    setLocked(Array.from({ length: nextCount }, (_, i) => Boolean(nextLocked[i])));
  };

  const toggleLock = (idx: number) => {
    setLocked((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {[1, 3, 5, 6, 8].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setCount(n);
                  regenerate(n, mood, locked);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer tabular-nums ${
                  count === n
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {n} {n === 1 ? 'Color' : 'Colors'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['any', 'pastel', 'vibrant', 'deep'] as RandomMood[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMood(m);
                  regenerate(count, m, locked);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                  mood === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => regenerate()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" /> Generate Random Colors
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {colors.map((hex, idx) => {
          const rgb = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
          const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
          const isLocked = Boolean(locked[idx]);
          return (
            <div
              key={`${idx}-${hex}`}
              className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 flex flex-col"
            >
              <div className="h-32 relative" style={{ backgroundColor: hex }}>
                <button
                  type="button"
                  onClick={() => toggleLock(idx)}
                  aria-label={isLocked ? `Unlock ${hex}` : `Lock ${hex}`}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 shadow-sm cursor-pointer"
                >
                  {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {hex}
                  </span>
                  <CopyButton text={hex} />
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {formatRgb(rgb)}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {formatHsl(hsl)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <RefreshCw className="w-3.5 h-3.5" />
          Lock any swatch to keep it fixed while rolling the rest.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={buildPaletteCssVariables(colors)} label="Copy CSS" />
          <button
            type="button"
            onClick={() => exportPaletteJson('random-palette', 'Random Color Palette', colors)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={() => exportPaletteCssVariables('random-palette', colors)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSS
          </button>
          <button
            type="button"
            onClick={() => exportPalettePng('random-palette', 'Random Color Palette', colors)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export PNG
          </button>
        </div>
      </div>
    </div>
  );
}
