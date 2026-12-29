import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Globe,
  Image as ImageIcon,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  buildPaletteCssVariables,
  createSavedPalette,
  exportPaletteCssVariables,
  exportPaletteJson,
  exportPalettePng,
  extractDominantColorsFromPixels,
  formatRgb,
  generatePalette,
  getNamedPalettes,
  getRelativeLuminance,
  hexToRgb,
  parseHex,
  parseImportedPaletteJson,
  rgbToHsl,
  saveNamedPalettes,
  type ExtractedColorStat,
  type SavedPalette,
} from '../../utils/color';
import { CopyButton } from '../../components/ui/CopyButton';
import { ColorValidationError } from '../../components/color/ColorSharedUi';

// ============================================================================
// TOOL 10: COLOR PALETTE GENERATOR (with Saved Palette Manager & JSON Import)
// ============================================================================

type PaletteScheme = 'complementary' | 'analogous' | 'triadic' | 'monochromatic';

export function ColorPaletteGeneratorTool() {
  const [baseHexInput, setBaseHexInput] = useState('#2563EB');
  const [scheme, setScheme] = useState<PaletteScheme>('analogous');
  const [count, setCount] = useState<3 | 4 | 5 | 6 | 8>(5);
  const [swatches, setSwatches] = useState<string[]>(() =>
    generatePalette('#2563EB', 'analogous', 5).map((s) => s.hex)
  );
  const [paletteName, setPaletteName] = useState('Brand Blue Palette');
  const [savedPalettes, setSavedPalettes] = useState<SavedPalette[]>(() => getNamedPalettes());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const parsedBase = parseHex(baseHexInput, { allowAlpha: false });
  const safeBaseHex = parsedBase.ok ? parsedBase.hex : '#2563EB';

  const regenerate = (nextBase = safeBaseHex, nextScheme = scheme, nextCount = count) => {
    setSwatches(generatePalette(nextBase, nextScheme, nextCount).map((s) => s.hex));
  };

  useEffect(() => {
    saveNamedPalettes(savedPalettes);
  }, [savedPalettes]);

  const handleBaseText = (val: string) => {
    setBaseHexInput(val);
    const p = parseHex(val, { allowAlpha: false });
    if (p.ok) {
      regenerate(p.hex, scheme, count);
    }
  };

  const handleSavePalette = () => {
    const entry = createSavedPalette(paletteName || `${scheme} Palette`, swatches);
    setSavedPalettes((prev) => [entry, ...prev].slice(0, 40));
    setStatusMsg(`Saved "${entry.name}" (${entry.colors.length} colors).`);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 256 * 1024) {
      setImportError('JSON file exceeds 256 KB limit.');
      return;
    }
    try {
      const txt = await file.text();
      const res = parseImportedPaletteJson(txt);
      if (!res.ok) {
        setImportError(res.error);
        return;
      }
      setImportError(null);
      setSavedPalettes((prev) => [...res.palettes, ...prev].slice(0, 40));
      setSwatches(res.palettes[0].colors.slice(0, 8));
      setPaletteName(res.palettes[0].name);
      setStatusMsg(`Imported ${res.palettes.length} palette(s) cleanly.`);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch {
      setImportError('Could not read the selected JSON file.');
    }
  };

  const cssVars = buildPaletteCssVariables(swatches, 'palette');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-4 space-y-1.5">
          <label htmlFor="pal-base-hex" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Base Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick base palette color"
              value={safeBaseHex}
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                setBaseHexInput(v);
                regenerate(v, scheme, count);
              }}
              className="w-11 h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
            />
            <input
              id="pal-base-hex"
              type="text"
              value={baseHexInput}
              onChange={(e) => handleBaseText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm uppercase text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="md:col-span-4 space-y-1.5">
          <label htmlFor="pal-scheme" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Harmony Scheme
          </label>
          <select
            id="pal-scheme"
            value={scheme}
            onChange={(e) => {
              const s = e.target.value as PaletteScheme;
              setScheme(s);
              regenerate(safeBaseHex, s, count);
            }}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="analogous">Analogous</option>
            <option value="complementary">Complementary</option>
            <option value="triadic">Triadic</option>
            <option value="monochromatic">Monochromatic</option>
          </select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <label htmlFor="pal-count" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Colors
          </label>
          <select
            id="pal-count"
            value={count}
            onChange={(e) => {
              const c = Number(e.target.value) as 3 | 4 | 5 | 6 | 8;
              setCount(c);
              regenerate(safeBaseHex, scheme, c);
            }}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          >
            {[3, 4, 5, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n} Colors
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <button
            type="button"
            onClick={() => regenerate(safeBaseHex, scheme, count)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" /> Generate
          </button>
        </div>
      </div>

      <ColorValidationError error={parsedBase.ok ? null : parsedBase.error} />

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {swatches.map((hex, idx) => {
          const rgb = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
          const isDark = getRelativeLuminance(rgb) < 0.25;
          return (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-950"
            >
              <div
                className="h-28 p-3 flex items-end justify-between"
                style={{ backgroundColor: hex }}
              >
                <span className={`font-mono text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {hex}
                </span>
                <input
                  type="color"
                  aria-label={`Customize swatch ${idx + 1}`}
                  value={hex}
                  onChange={(e) => {
                    const next = [...swatches];
                    next[idx] = e.target.value.toUpperCase();
                    setSwatches(next);
                  }}
                  className="w-7 h-7 rounded border border-white/50 cursor-pointer bg-transparent"
                />
              </div>
              <div className="p-2.5 space-y-2">
                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatRgb(rgb)}
                </div>
                <CopyButton text={hex} label="Copy" className="w-full py-1.5 text-xs" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Save, Import, & Export Controls */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            aria-label="Palette Name"
            value={paletteName}
            onChange={(e) => setPaletteName(e.target.value)}
            placeholder="Palette name..."
            className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleSavePalette}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" /> Save Palette
          </button>
          <button
            type="button"
            onClick={() => exportPaletteJson('color-palette', paletteName, swatches)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => exportPaletteCssVariables('color-palette-vars', swatches, 'brand')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSS
          </button>
          <button
            type="button"
            onClick={() => exportPalettePng('color-palette', paletteName, swatches)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import JSON
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => handleImportJson(e.target.files?.[0])}
            />
          </label>
        </div>

        <ColorValidationError error={importError} />
        {statusMsg && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{statusMsg}</p>}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">CSS Custom Properties</span>
            <CopyButton text={cssVars} label="Copy CSS" className="py-1 text-xs" />
          </div>
          <pre className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-mono text-xs text-slate-800 dark:text-slate-200 overflow-x-auto">
            {cssVars}
          </pre>
        </div>
      </div>

      {/* Saved Palettes Manager */}
      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Saved Palettes ({savedPalettes.length})
          </h3>
          <button
            type="button"
            onClick={() => {
              setBaseHexInput('#2563EB');
              setScheme('analogous');
              setCount(5);
              regenerate('#2563EB', 'analogous', 5);
            }}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Workspace
          </button>
        </div>

        {savedPalettes.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No named palettes saved yet. Click Save Palette above or import a JSON palette file.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedPalettes.map((pal) => (
              <div
                key={pal.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  {editingId === pal.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const clean = editingName.trim().slice(0, 80);
                        if (clean) {
                          setSavedPalettes((prev) =>
                            prev.map((x) => (x.id === pal.id ? { ...x, name: clean, updatedAt: new Date().toISOString() } : x))
                          );
                        }
                        setEditingId(null);
                      }}
                      className="flex items-center gap-1.5 flex-1"
                    >
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="flex-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                        autoFocus
                      />
                      <button type="submit" className="text-xs font-semibold text-blue-600 cursor-pointer">
                        Save
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSwatches(pal.colors.slice(0, 8));
                        setPaletteName(pal.name);
                      }}
                      className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 cursor-pointer truncate"
                    >
                      {pal.name}
                    </button>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(pal.id);
                        setEditingName(pal.name);
                      }}
                      aria-label={`Rename ${pal.name}`}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedPalettes((prev) => prev.filter((x) => x.id !== pal.id))}
                      aria-label={`Delete ${pal.name}`}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex h-7 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800">
                  {pal.colors.map((c, idx) => (
                    <div
                      key={`${pal.id}-${idx}`}
                      className="flex-1"
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 11: IMAGE COLOR EXTRACTOR (100% Client-Side Canvas Processing)
// ============================================================================

const ALLOWED_IMG_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

function buildSampleImageDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 300;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 480, 300);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(0.5, '#1D4ED8');
  grad.addColorStop(1, '#0D9488');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 480, 300);

  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(360, 95, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F43F5E';
  ctx.fillRect(40, 190, 140, 75);

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(210, 210, 220, 40);
  return canvas.toDataURL('image/png');
}

export function ImageColorExtractorTool() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [colorCount, setColorCount] = useState(6);
  const [extracted, setExtracted] = useState<ExtractedColorStat[]>([]);
  const [selectedHexes, setSelectedHexes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const analyzeImageSource = (src: string, maxColors = colorCount) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 220;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h).data;
      const stats = extractDominantColorsFromPixels(imgData, maxColors, 36);
      setExtracted(stats);
      setSelectedHexes(stats.map((s) => s.hex));
    };
    img.onerror = () => setError('Failed to decode the selected image.');
    img.src = src;
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_IMG_TYPES.has(file.type)) {
      setError('Unsupported file format. Upload a PNG, JPG/JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image exceeds the 15 MB safety limit.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        analyzeImageSource(reader.result, colorCount);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleSelect = (hex: string) => {
    setSelectedHexes((prev) =>
      prev.includes(hex) ? prev.filter((x) => x !== hex) : [...prev, hex]
    );
  };

  const exportList = selectedHexes.length > 0 ? selectedHexes : extracted.map((e) => e.hex);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <Upload className="w-4 h-4" /> Upload Image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>

        <button
          type="button"
          onClick={() => {
            setError(null);
            const sample = buildSampleImageDataUrl();
            setImageUrl(sample);
            analyzeImageSource(sample, colorCount);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ImageIcon className="w-4 h-4" /> Load Sample Image
        </button>

        <div className="flex items-center gap-2 ml-auto">
          <label htmlFor="img-ext-cnt" className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Max Colors
          </label>
          <select
            id="img-ext-cnt"
            value={colorCount}
            onChange={(e) => {
              const c = Number(e.target.value);
              setColorCount(c);
              if (imageUrl) analyzeImageSource(imageUrl, c);
            }}
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {[4, 6, 8, 10, 12].map((n) => (
              <option key={n} value={n}>
                {n} colors
              </option>
            ))}
          </select>
        </div>
      </div>

      <ColorValidationError error={error} />

      {!imageUrl ? (
        <div className="p-10 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Upload a PNG, JPG, JPEG, or WebP image to extract its dominant color palette locally in your browser.
          </p>
          <p className="text-xs text-slate-500">Zero image bytes are ever uploaded to external servers.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <img
              src={imageUrl}
              alt="Uploaded source for palette extraction"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 object-contain max-h-80 bg-slate-50 dark:bg-slate-950"
            />
            {exportList.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => exportPaletteJson('image-colors', 'Image Palette', exportList)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => exportPaletteCssVariables('image-colors-vars', exportList, 'img-color')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSS
                </button>
                <button
                  type="button"
                  onClick={() => exportPalettePng('image-colors', 'Extracted Image Colors', exportList)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export PNG
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            {extracted.map((item) => {
              const selected = selectedHexes.includes(item.hex);
              return (
                <div
                  key={item.hex}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-3"
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleSelect(item.hex)}
                    aria-label={`Include ${item.hex} in export`}
                    className="accent-blue-600 cursor-pointer"
                  />
                  <div
                    className="w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                    style={{ backgroundColor: item.hex }}
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {item.hex}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {item.percentage}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.min(100, item.percentage)}%`, backgroundColor: item.hex }}
                      />
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {formatRgb(item.rgb)} · hsl({item.hsl.h}, {item.hsl.s}%, {item.hsl.l}%)
                    </div>
                  </div>
                  <CopyButton text={item.hex} label="HEX" />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TOOL 12: WEBSITE COLOR EXTRACTOR (SSRF-Protected Backend Fetch)
// ============================================================================

interface WebExtractResponse {
  url: string;
  status: number;
  truncated: boolean;
  stylesheetsScanned: number;
  totalOccurrences: number;
  uniqueColors: number;
  colors: Array<{
    hex: string;
    count: number;
    percentage: number;
    roles: string[];
  }>;
}

export function WebsiteColorExtractorTool() {
  const [urlInput, setUrlInput] = useState('https://example.com');
  const [roleFilter, setRoleFilter] = useState<'all' | 'background' | 'text' | 'border' | 'css-variable'>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<WebExtractResponse | null>(null);

  const handleExtract = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = urlInput.trim();
    if (!clean) {
      setError('Enter a public website URL (e.g. https://example.com).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/color/extract-website?url=${encodeURIComponent(clean)}`);
      const json = (await resp.json()) as Partial<WebExtractResponse> & { error?: string };
      if (!resp.ok) {
        setError(json.error || `Request failed with status ${resp.status}.`);
        setData(null);
      } else {
        setData(json as WebExtractResponse);
      }
    } catch {
      setError('Network error while inspecting the website.');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const filteredColors = useMemo(() => {
    if (!data) return [];
    if (roleFilter === 'all') return data.colors;
    return data.colors.filter((c) => c.roles.includes(roleFilter));
  }, [data, roleFilter]);

  return (
    <div className="space-y-6">
      <form onSubmit={handleExtract} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Public Website URL"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com"
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
          {loading ? 'Inspecting...' : 'Extract Colors'}
        </button>
      </form>

      <ColorValidationError error={error} />

      {data && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              Scanned <strong className="font-mono text-slate-900 dark:text-white">{data.url}</strong>
              <span aria-hidden="true"> · </span>
              <span>{data.stylesheetsScanned} stylesheet(s)</span>
              <span aria-hidden="true"> · </span>
              <span>{data.uniqueColors} unique colors ({data.totalOccurrences} occurrences)</span>
            </div>

            {filteredColors.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportPaletteJson('website-colors', data.url, filteredColors.map((c) => c.hex))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => exportPaletteCssVariables('website-colors', filteredColors.map((c) => c.hex), 'site')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Export CSS
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
            {(
              [
                ['all', 'All Colors'],
                ['background', 'Backgrounds'],
                ['text', 'Text'],
                ['border', 'Borders'],
                ['css-variable', 'CSS Variables'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRoleFilter(val)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  roleFilter === val
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredColors.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No inline or stylesheet CSS colors matched this filter on the fetched document. Some sites render styles inside dynamically hydrated JavaScript bundles.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredColors.map((item) => {
                const rgb = hexToRgb(item.hex) || { r: 0, g: 0, b: 0 };
                const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
                return (
                  <div
                    key={item.hex}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-3"
                  >
                    <div
                      className="w-11 h-11 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                      style={{ backgroundColor: item.hex }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                          {item.hex}
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {item.count}× ({item.percentage}%)
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.roles.join(' · ')}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 truncate">
                        hsl({hsl.h}, {hsl.s}%, {hsl.l}%)
                      </div>
                    </div>
                    <CopyButton text={item.hex} label="HEX" className="px-2.5 py-1.5 text-xs" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
