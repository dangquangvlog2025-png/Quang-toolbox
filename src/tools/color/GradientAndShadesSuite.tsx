import { useState } from 'react';
import { Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  buildGradientCss,
  buildGradientSvg,
  exportPaletteCssVariables,
  exportPaletteJson,
  exportPalettePng,
  formatRgb,
  generateShadesScale,
  generateTintsShadesTones,
  getRelativeLuminance,
  hexToRgb,
  parseHex,
  renderGradientToCanvas,
  type GradientConfig,
  type GradientStop,
} from '../../utils/color';
import { downloadBlob, downloadTextFile } from '../../utils/browser';
import { CopyButton } from '../../components/ui/CopyButton';
import { ColorValidationError } from '../../components/color/ColorSharedUi';

const DEFAULT_STOPS: GradientStop[] = [
  { id: 's1', color: '#1E3A8A', position: 0, opacity: 1 },
  { id: 's2', color: '#0D9488', position: 100, opacity: 1 },
];

// ============================================================================
// TOOL 13: GRADIENT GENERATOR
// ============================================================================

export function GradientGeneratorTool() {
  const [type, setType] = useState<'linear' | 'radial'>('linear');
  const [angle, setAngle] = useState(135);
  const [radialShape, setRadialShape] = useState<'circle' | 'ellipse'>('circle');
  const [centerX, setCenterX] = useState(50);
  const [centerY, setCenterY] = useState(50);
  const [stops, setStops] = useState<GradientStop[]>(DEFAULT_STOPS);

  const config: GradientConfig = { type, angle, radialShape, centerX, centerY, stops };
  const gradientCss = buildGradientCss(config);

  const addStop = () => {
    if (stops.length >= 8) return;
    setStops((prev) => [
      ...prev,
      { id: `s_${Date.now()}`, color: '#F59E0B', position: 50, opacity: 1 },
    ]);
  };

  const updateStop = (id: string, patch: Partial<GradientStop>) => {
    setStops((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeStop = (id: string) => {
    if (stops.length <= 2) return;
    setStops((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <div
        className="w-full h-56 rounded-xl border border-slate-200 dark:border-slate-700 shadow-inner"
        style={{ backgroundImage: gradientCss }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
            {(['linear', 'radial'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                  type === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t} Gradient
              </button>
            ))}
          </div>

          {type === 'linear' ? (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <label htmlFor="grad-angle">Direction Angle</label>
                <span className="font-mono tabular-nums">{angle}°</span>
              </div>
              <input
                id="grad-angle"
                type="range"
                min={0}
                max={360}
                value={angle}
                onChange={(e) => setAngle(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[0, 45, 90, 135, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setAngle(deg)}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="grad-rshape" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Radial Shape
                </label>
                <select
                  id="grad-rshape"
                  value={radialShape}
                  onChange={(e) => setRadialShape(e.target.value as 'circle' | 'ellipse')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                >
                  <option value="circle">Circle</option>
                  <option value="ellipse">Ellipse</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-slate-500">Center X ({centerX}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={centerX}
                    onChange={(e) => setCenterX(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-500">Center Y ({centerY}%)</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={centerY}
                    onChange={(e) => setCenterY(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Gradient Value</span>
              <CopyButton text={`background: ${gradientCss};`} label="Copy CSS" className="py-1 text-xs" />
            </div>
            <code className="block font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
              {gradientCss}
            </code>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Color Stops ({stops.length})
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setType('linear');
                  setAngle(135);
                  setStops(DEFAULT_STOPS);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <button
                type="button"
                onClick={addStop}
                disabled={stops.length >= 8}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Stop
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {stops.map((stop, idx) => (
              <div
                key={stop.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-wrap items-center gap-3"
              >
                <input
                  type="color"
                  aria-label={`Stop ${idx + 1} color`}
                  value={stop.color}
                  onChange={(e) => updateStop(stop.id, { color: e.target.value.toUpperCase() })}
                  className="w-10 h-9 rounded border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                />
                <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 w-18">
                  {stop.color}
                </span>
                <div className="flex-1 min-w-[140px] flex items-center gap-2">
                  <input
                    type="range"
                    aria-label={`Stop ${idx + 1} position`}
                    min={0}
                    max={100}
                    value={stop.position}
                    onChange={(e) => updateStop(stop.id, { position: Number(e.target.value) })}
                    className="flex-1 accent-blue-600 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums w-10 text-right">
                    {stop.position}%
                  </span>
                </div>
                <button
                  type="button"
                  disabled={stops.length <= 2}
                  onClick={() => removeStop(stop.id)}
                  aria-label={`Remove stop ${idx + 1}`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 14: CSS GRADIENT GENERATOR (Linear, Radial, Conic + PNG / SVG Export)
// ============================================================================

export function CssGradientGeneratorTool() {
  const [type, setType] = useState<'linear' | 'radial' | 'conic'>('linear');
  const [angle, setAngle] = useState(120);
  const [radialShape, setRadialShape] = useState<'circle' | 'ellipse'>('ellipse');
  const [centerX, setCenterX] = useState(50);
  const [centerY, setCenterY] = useState(50);
  const [repeating, setRepeating] = useState(false);
  const [stops, setStops] = useState<GradientStop[]>([
    { id: 'c1', color: '#0F172A', position: 0, opacity: 1 },
    { id: 'c2', color: '#2563EB', position: 55, opacity: 1 },
    { id: 'c3', color: '#14B8A6', position: 100, opacity: 1 },
  ]);

  const config: GradientConfig = { type, angle, radialShape, centerX, centerY, repeating, stops };
  const gradientValue = buildGradientCss(config);
  const cssCode = `background-color: ${stops[0]?.color || '#0F172A'};\nbackground-image: ${gradientValue};`;

  const exportPng = () => {
    const canvas = renderGradientToCanvas(config, 1600, 900);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(`gradient-${type}.png`, blob);
    }, 'image/png');
  };

  const exportSvg = () => {
    const svg = buildGradientSvg(config, 1600, 900);
    downloadTextFile(`gradient-${type}.svg`, svg, 'image/svg+xml;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div
        className="w-full h-52 rounded-xl border border-slate-200 dark:border-slate-700 shadow-inner"
        style={{ backgroundImage: gradientValue }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {(['linear', 'radial', 'conic'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                type === t
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t}-gradient
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={repeating}
            onChange={(e) => setRepeating(e.target.checked)}
            className="accent-blue-600"
          />
          Repeating
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
          {type !== 'conic' && (
            <button
              type="button"
              onClick={exportSvg}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> SVG
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (stops.length < 6) {
                setStops((prev) => [...prev, { id: `c_${Date.now()}`, color: '#F59E0B', position: 80, opacity: 1 }]);
              }
            }}
            disabled={stops.length >= 6}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Stop
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {type !== 'radial' && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Angle ({angle}°)
            </label>
            <input
              type="range"
              min={0}
              max={360}
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        )}
        {type !== 'linear' && (
          <>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Origin X ({centerX}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={centerX}
                onChange={(e) => setCenterX(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Origin Y ({centerY}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={centerY}
                onChange={(e) => setCenterY(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          </>
        )}
        {type === 'radial' && (
          <div className="space-y-1">
            <label htmlFor="css-rshape" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Shape
            </label>
            <select
              id="css-rshape"
              value={radialShape}
              onChange={(e) => setRadialShape(e.target.value as 'circle' | 'ellipse')}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="circle">circle</option>
              <option value="ellipse">ellipse</option>
            </select>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {stops.map((stop, idx) => (
          <div
            key={stop.id}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center gap-3"
          >
            <input
              type="color"
              aria-label={`CSS stop ${idx + 1} color`}
              value={stop.color}
              onChange={(e) =>
                setStops((prev) =>
                  prev.map((x) => (x.id === stop.id ? { ...x, color: e.target.value.toUpperCase() } : x))
                )
              }
              className="w-9 h-8 rounded border border-slate-200 cursor-pointer"
            />
            <span className="font-mono text-xs w-16">{stop.color}</span>
            <div className="flex-1 min-w-[120px] flex items-center gap-2">
              <span className="text-[11px] text-slate-500">Pos</span>
              <input
                type="range"
                min={0}
                max={100}
                value={stop.position}
                onChange={(e) =>
                  setStops((prev) =>
                    prev.map((x) => (x.id === stop.id ? { ...x, position: Number(e.target.value) } : x))
                  )
                }
                className="flex-1 accent-blue-600"
              />
              <span className="font-mono text-xs w-9 text-right tabular-nums">{stop.position}%</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Alpha</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={stop.opacity ?? 1}
                onChange={(e) =>
                  setStops((prev) =>
                    prev.map((x) => (x.id === stop.id ? { ...x, opacity: Number(e.target.value) } : x))
                  )
                }
                className="w-20 accent-blue-600"
              />
              <span className="font-mono text-xs w-8 tabular-nums">{(stop.opacity ?? 1).toFixed(2)}</span>
            </div>
            <button
              type="button"
              disabled={stops.length <= 2}
              onClick={() => setStops((prev) => prev.filter((x) => x.id !== stop.id))}
              aria-label={`Delete stop ${idx + 1}`}
              className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-400">Generated CSS Code</span>
          <CopyButton text={cssCode} label="Copy CSS" variant="primary" className="py-1 text-xs" />
        </div>
        <pre className="font-mono text-xs sm:text-sm overflow-x-auto leading-relaxed">{cssCode}</pre>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 15: COLOR SHADES GENERATOR
// ============================================================================

export function ColorShadesGeneratorTool() {
  const [hexInput, setHexInput] = useState('#2563EB');
  const [steps, setSteps] = useState<number>(11);

  const parsed = parseHex(hexInput, { allowAlpha: false });
  const baseHex = parsed.ok ? parsed.hex : '#2563EB';
  const scale = generateShadesScale(baseHex, steps);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5 flex-1 min-w-[220px]">
          <label htmlFor="shades-hex" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Base Color (HEX)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick shade base color"
              value={baseHex}
              onChange={(e) => setHexInput(e.target.value.toUpperCase())}
              className="w-11 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
            />
            <input
              id="shades-hex"
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="shades-steps" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Scale Steps
          </label>
          <select
            id="shades-steps"
            value={steps}
            onChange={(e) => setSteps(Number(e.target.value))}
            className="px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            {[5, 7, 9, 11, 15].map((n) => (
              <option key={n} value={n}>
                {n} shades
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportPaletteCssVariables('color-shades', scale.map((s) => s.hex), 'shade')}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSS
          </button>
          <button
            type="button"
            onClick={() => exportPaletteJson('color-shades', `Shades of ${baseHex}`, scale.map((s) => s.hex))}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => exportPalettePng('color-shades', `Shades of ${baseHex}`, scale.map((s) => s.hex))}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
        </div>
      </div>

      <ColorValidationError error={parsed.ok ? null : parsed.error} />

      <div className="flex h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
        {scale.map((sw, i) => {
          const isDark = getRelativeLuminance(sw.rgb) < 0.25;
          return (
            <div
              key={i}
              className="flex-1 flex items-end justify-center pb-2"
              style={{ backgroundColor: sw.hex }}
              title={`${sw.role}: ${sw.hex}`}
            >
              <span className={`hidden sm:inline font-mono text-[10px] font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {sw.hex}
              </span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {scale.map((sw, idx) => (
          <div
            key={idx}
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-3"
          >
            <div
              className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
              style={{ backgroundColor: sw.hex }}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">{sw.role}</div>
              <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">{sw.hex}</div>
              <div className="font-mono text-[11px] text-slate-500">{formatRgb(sw.rgb)}</div>
            </div>
            <CopyButton text={sw.hex} label="HEX" className="px-2.5 py-1.5 text-xs" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 16: COLOR TINT & SHADE GENERATOR (Tints, Shades, Tones)
// ============================================================================

export function ColorTintShadeGeneratorTool() {
  const [hexInput, setHexInput] = useState('#0D9488');
  const [intensity, setIntensity] = useState(85);
  const [steps, setSteps] = useState(7);

  const parsed = parseHex(hexInput, { allowAlpha: false });
  const baseHex = parsed.ok ? parsed.hex : '#0D9488';
  const { tints, shades, tones } = generateTintsShadesTones(baseHex, steps, intensity);

  const groups = [
    { title: 'Tints (Mixed with White #FFFFFF)', items: tints },
    { title: 'Shades (Mixed with Black #000000)', items: shades },
    { title: 'Tones (Mixed with Gray #808080)', items: tones },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-4 space-y-1.5">
          <label htmlFor="tst-hex" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Base Color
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
              id="tst-hex"
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase"
            />
          </div>
        </div>

        <div className="md:col-span-5 space-y-1.5">
          <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <label htmlFor="tst-intensity">Maximum Mixing Intensity</label>
            <span className="font-mono tabular-nums">{intensity}%</span>
          </div>
          <input
            id="tst-intensity"
            type="range"
            min={20}
            max={100}
            value={intensity}
            onChange={(e) => setIntensity(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="md:col-span-3 space-y-1.5">
          <label htmlFor="tst-steps" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Steps per Row
          </label>
          <select
            id="tst-steps"
            value={steps}
            onChange={(e) => setSteps(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          >
            {[5, 7, 9, 11].map((n) => (
              <option key={n} value={n}>
                {n} swatches
              </option>
            ))}
          </select>
        </div>
      </div>

      <ColorValidationError error={parsed.ok ? null : parsed.error} />

      <div className="space-y-6">
        {groups.map((group) => (
          <div key={group.title} className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{group.title}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {group.items.map((sw, idx) => {
                const isDark = getRelativeLuminance(sw.rgb) < 0.25;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-950"
                  >
                    <div
                      className="h-20 p-2 flex flex-col justify-between"
                      style={{ backgroundColor: sw.hex }}
                    >
                      <span className={`text-[10px] font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        {sw.role}
                      </span>
                      <span className={`font-mono text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {sw.hex}
                      </span>
                    </div>
                    <div className="p-1.5">
                      <CopyButton text={sw.hex} label="Copy" className="w-full py-1 text-[11px]" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
