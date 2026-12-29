import { useState } from 'react';
import JSZip from 'jszip';
import heic2any from 'heic2any';
import { Download, Loader2, Trash2, RefreshCw } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { formatBytes } from '../../utils/pdfjs';
import { downloadBlob } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

interface ConvertedItem {
  id: string;
  sourceFile: File;
  originalName: string;
  originalSize: number;
  outName: string;
  outBlob: Blob;
  previewUrl: string;
}

/** Strip dangerous active elements/attributes from SVG before rasterizing */
function sanitizeSvgText(raw: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(raw, 'image/svg+xml');
  const parserErr = doc.querySelector('parsererror');
  if (parserErr) throw new Error('Invalid SVG markup.');

  doc.querySelectorAll('script, foreignObject, iframe, object, embed').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      const n = attr.name.toLowerCase();
      const v = attr.value.trim().toLowerCase();
      if (n.startsWith('on') || ((n === 'href' || n === 'xlink:href') && v.startsWith('javascript:'))) {
        el.removeAttribute(attr.name);
      }
    });
  });

  const svg = doc.documentElement;
  if (!svg.getAttribute('xmlns')) {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  return new XMLSerializer().serializeToString(svg);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Could not decode image file.'));
    img.src = src;
  });
}

async function convertViaCanvas(
  file: File,
  targetMime: 'image/jpeg' | 'image/png' | 'image/webp',
  quality: number,
  bgColor: string | null,
  maxWidth: number | null,
  scale = 1,
  isSvg = false
): Promise<Blob> {
  let srcUrl = '';
  if (isSvg) {
    const cleanSvg = sanitizeSvgText(await file.text());
    srcUrl = URL.createObjectURL(new Blob([cleanSvg], { type: 'image/svg+xml;charset=utf-8' }));
  } else {
    srcUrl = URL.createObjectURL(file);
  }
  try {
    const img = await loadImage(srcUrl);
    let w = (img.naturalWidth || 800) * scale;
    let h = (img.naturalHeight || 600) * scale;
    if (maxWidth && w > maxWidth) {
      const ratio = maxWidth / w;
      w = maxWidth;
      h = Math.round(h * ratio);
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    const ctx = canvas.getContext('2d')!;
    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) =>
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Canvas encoding failed.'))), targetMime, quality / 100)
    );
  } finally {
    URL.revokeObjectURL(srcUrl);
  }
}

async function convertHeicWithFallback(
  file: File,
  targetMime: 'image/jpeg' | 'image/png' | 'image/webp',
  quality: number
): Promise<Blob> {
  // Attempt native browser decode first (Safari/macOS natively decode HEIC/HEIF)
  try {
    return await convertViaCanvas(file, targetMime, quality, targetMime === 'image/jpeg' ? '#ffffff' : null, null, 1, false);
  } catch {
    // Fall back to WASM/JS decoder (heic2any)
  }
  try {
    const converted = await heic2any({
      blob: file,
      toType: targetMime === 'image/webp' ? 'image/jpeg' : targetMime,
      quality: targetMime === 'image/png' ? undefined : quality / 100,
    });
    return Array.isArray(converted) ? converted[0] : converted;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `This HEIC/HEIF variant could not be decoded by your browser codec or heic2any (${detail}). Some newer iPhone 10-bit HEIF/HDR files require exporting as JPG/PNG on the device first or opening in Safari.`
    );
  }
}

function ImageBatchBase({
  accept,
  label,
  hint,
  targetExt,
  targetMime,
  allowFormatSwitch = false,
  showBgColor = false,
  showQuality = true,
  showMaxWidth = false,
  showScale = false,
  isSvg = false,
  isHeic = false,
}: {
  accept: string;
  label: string;
  hint: string;
  targetExt: 'jpg' | 'png' | 'webp';
  targetMime: 'image/jpeg' | 'image/png' | 'image/webp';
  allowFormatSwitch?: boolean;
  showBgColor?: boolean;
  showQuality?: boolean;
  showMaxWidth?: boolean;
  showScale?: boolean;
  isSvg?: boolean;
  isHeic?: boolean;
}) {
  const [items, setItems] = useState<ConvertedItem[]>([]);
  const [fmt, setFmt] = useState<'jpg' | 'png' | 'webp'>(targetExt);
  const [quality, setQuality] = useState(82);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [transparentBg, setTransparentBg] = useState(true);
  const [maxWidth, setMaxWidth] = useState(0);
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const activeExt = allowFormatSwitch ? fmt : targetExt;
  const activeMime: 'image/jpeg' | 'image/png' | 'image/webp' = allowFormatSwitch
    ? fmt === 'png'
      ? 'image/png'
      : fmt === 'webp'
        ? 'image/webp'
        : 'image/jpeg'
    : targetMime;

  const convertOne = async (
    file: File,
    mime: 'image/jpeg' | 'image/png' | 'image/webp',
    ext: 'jpg' | 'png' | 'webp'
  ): Promise<ConvertedItem> => {
    let outBlob: Blob;
    if (isHeic) {
      outBlob = await convertHeicWithFallback(file, mime, quality);
    } else {
      const resolvedBg =
        mime === 'image/jpeg'
          ? bgColor
          : showBgColor && !transparentBg
            ? bgColor
            : null;
      outBlob = await convertViaCanvas(
        file,
        mime,
        quality,
        resolvedBg,
        maxWidth > 0 ? maxWidth : null,
        showScale ? scale : 1,
        isSvg
      );
    }
    const cleanBase = sanitizeOutputFilename(file.name.replace(/\.[^.]+$/, '') || 'image');
    return {
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      sourceFile: file,
      originalName: file.name,
      originalSize: file.size,
      outName: `${cleanBase}.${ext}`,
      outBlob,
      previewUrl: URL.createObjectURL(outBlob),
    };
  };

  const processFiles = async (files: File[]) => {
    setBusy(true);
    setError('');
    const results: ConvertedItem[] = [];
    try {
      for (const file of files) {
        results.push(await convertOne(file, activeMime, activeExt));
      }
      setItems((prev) => [...prev, ...results]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  const reprocessAll = async () => {
    if (items.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const next: ConvertedItem[] = [];
      for (const it of items) {
        next.push(await convertOne(it.sourceFile, activeMime, activeExt));
      }
      items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
      setItems(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-compression failed.');
    } finally {
      setBusy(false);
    }
  };

  const clearAll = () => {
    items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    setItems([]);
    setError('');
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    items.forEach((it) => zip.file(it.outName, it.outBlob));
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(`converted_images_${activeExt}.zip`, blob);
  };

  const totalOrig = items.reduce((s, i) => s + i.originalSize, 0);
  const totalOut = items.reduce((s, i) => s + i.outBlob.size, 0);
  const deltaPct = totalOrig > 0 ? Math.round(((totalOut - totalOrig) / totalOrig) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
        {allowFormatSwitch && (
          <label className="flex items-center gap-2 font-medium">
            Format:
            <select
              value={fmt}
              onChange={(e) => setFmt(e.target.value as 'jpg' | 'png' | 'webp')}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="jpg">JPG</option>
              <option value="webp">WebP (Smallest)</option>
              <option value="png">PNG (Lossless)</option>
            </select>
          </label>
        )}
        {showQuality && activeMime !== 'image/png' && (
          <label className="flex items-center gap-2 font-medium tabular-nums">
            Quality: {quality}%
            <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
          </label>
        )}
        {showBgColor && (
          <div className="flex items-center gap-2">
            {activeMime !== 'image/jpeg' && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={transparentBg} onChange={(e) => setTransparentBg(e.target.checked)} />
                Transparent
              </label>
            )}
            {(activeMime === 'image/jpeg' || !transparentBg) && (
              <label className="flex items-center gap-1.5">
                Background:
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-6 h-6 rounded border cursor-pointer" />
              </label>
            )}
          </div>
        )}
        {showMaxWidth && (
          <label className="flex items-center gap-2">
            Max width:
            <select
              value={maxWidth}
              onChange={(e) => setMaxWidth(Number(e.target.value))}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value={0}>Original</option>
              <option value={1920}>1920 px</option>
              <option value={1280}>1280 px</option>
              <option value={1024}>1024 px</option>
              <option value={800}>800 px</option>
              <option value={640}>640 px</option>
            </select>
          </label>
        )}
        {showScale && (
          <label className="flex items-center gap-2">
            DPI Scale:
            <select
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value={1}>1x</option>
              <option value={2}>2x</option>
              <option value={3}>3x</option>
              <option value={4}>4x</option>
            </select>
          </label>
        )}
        {items.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={reprocessAll}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Apply Settings
          </button>
        )}
      </div>

      <FileDropzone accept={accept} multiple label={label} hint={hint} onFiles={processFiles} disabled={busy} />

      {busy && (
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
          Processing images locally...
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              {items.length} file(s) • {formatBytes(totalOrig)} →{' '}
              <strong className={deltaPct <= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                {formatBytes(totalOut)} ({deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`})
              </strong>
            </span>
            <div className="flex items-center gap-2">
              {items.length > 1 && (
                <button
                  type="button"
                  onClick={downloadZip}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download All ZIP
                </button>
              )}
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((it) => {
              const itemPct = it.originalSize > 0 ? Math.round(((it.outBlob.size - it.originalSize) / it.originalSize) * 100) : 0;
              return (
                <div key={it.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <div className="h-28 rounded-lg bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                    <img src={it.previewUrl} alt={it.outName} className="max-h-full max-w-full object-contain" />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-100">{it.outName}</span>
                    <span className={`shrink-0 font-semibold tabular-nums ${itemPct <= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {itemPct > 0 ? `+${itemPct}%` : `${itemPct}%`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{formatBytes(it.originalSize)} → {formatBytes(it.outBlob.size)}</span>
                    <button
                      type="button"
                      onClick={() => downloadBlob(it.outName, it.outBlob)}
                      className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> Save
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function CompressImagesTool() {
  return (
    <ImageBatchBase
      accept="image/*"
      label="Drop JPG, PNG, or WebP images to compress"
      hint="Adjust format, quality, and max width, then click Apply Settings to compare size savings live."
      targetExt="jpg"
      targetMime="image/jpeg"
      allowFormatSwitch
      showQuality
      showMaxWidth
      showBgColor
    />
  );
}

export function PngToJpgTool() {
  return (
    <ImageBatchBase
      accept=".png,image/png"
      label="Drop PNG images to convert to JPG"
      hint="Choose a background color to flatten transparent PNG regions."
      targetExt="jpg"
      targetMime="image/jpeg"
      showBgColor
      showQuality
    />
  );
}

export function JpgToPngTool() {
  return (
    <ImageBatchBase
      accept=".jpg,.jpeg,image/jpeg"
      label="Drop JPG images to convert to lossless PNG"
      hint="Batch-convert multiple JPEG photos to PNG with instant ZIP export."
      targetExt="png"
      targetMime="image/png"
      showQuality={false}
    />
  );
}

export function HeicToJpgTool() {
  return (
    <ImageBatchBase
      accept=".heic,.heif,image/heic,image/heif"
      label="Drop iPhone HEIC/HEIF photos to convert to JPG"
      hint="Tries native browser decoding first, then falls back to heic2any locally."
      targetExt="jpg"
      targetMime="image/jpeg"
      showQuality
      isHeic
    />
  );
}

export function HeicToPngTool() {
  return (
    <ImageBatchBase
      accept=".heic,.heif,image/heic,image/heif"
      label="Drop iPhone HEIC/HEIF photos to convert to PNG"
      hint="Tries native browser decoding first, then falls back to heic2any locally."
      targetExt="png"
      targetMime="image/png"
      showQuality={false}
      isHeic
    />
  );
}

export function WebpToJpgTool() {
  return (
    <ImageBatchBase
      accept=".webp,image/webp"
      label="Drop WebP images to convert to JPG"
      hint="Flatten WebP transparency onto a custom background color."
      targetExt="jpg"
      targetMime="image/jpeg"
      showBgColor
      showQuality
    />
  );
}

export function WebpToPngTool() {
  return (
    <ImageBatchBase
      accept=".webp,image/webp"
      label="Drop WebP images to convert to PNG"
      hint="Preserves transparency with lossless PNG output."
      targetExt="png"
      targetMime="image/png"
      showQuality={false}
    />
  );
}

export function SvgToJpgTool() {
  return (
    <ImageBatchBase
      accept=".svg,image/svg+xml"
      label="Drop SVG vector files to rasterize as JPG"
      hint="Sanitizes SVG markup and renders at crisp DPI scale factors."
      targetExt="jpg"
      targetMime="image/jpeg"
      showBgColor
      showQuality
      showScale
      isSvg
    />
  );
}

export function SvgToPngTool() {
  return (
    <ImageBatchBase
      accept=".svg,image/svg+xml"
      label="Drop SVG vector files to rasterize as PNG"
      hint="Sanitizes SVG markup and exports crisp transparent or solid PNGs."
      targetExt="png"
      targetMime="image/png"
      showBgColor
      showQuality={false}
      showScale
      isSvg
    />
  );
}
