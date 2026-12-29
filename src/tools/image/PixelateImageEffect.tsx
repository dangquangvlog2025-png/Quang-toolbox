import { useState, useRef, useEffect, type ChangeEvent } from 'react';
import { Download, Upload, RotateCcw } from 'lucide-react';
import { downloadDataUrl } from '../../utils/browser';

const MAX_FILE_BYTES = 15 * 1024 * 1024;

export default function PixelateImageEffect() {
  const [originalUrl, setOriginalUrl] = useState<string>('');
  const [pixelSize, setPixelSize] = useState(14);
  const [intensity, setIntensity] = useState(100);
  const [compare, setCompare] = useState(50);
  const [error, setError] = useState('');
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [resultUrl, setResultUrl] = useState('');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Image exceeds the 15 MB browser limit.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setDimensions({ w: img.naturalWidth, h: img.naturalHeight });
        setOriginalUrl(url);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !originalUrl) return;

    const w = img.naturalWidth;
    const h = img.naturalHeight;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw pixelated layer onto temp canvas
    const smallW = Math.max(1, Math.floor(w / Math.max(1, pixelSize)));
    const smallH = Math.max(1, Math.floor(h / Math.max(1, pixelSize)));
    const off = document.createElement('canvas');
    off.width = smallW;
    off.height = smallH;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;

    offCtx.imageSmoothingEnabled = false;
    offCtx.drawImage(img, 0, 0, smallW, smallH);

    // Draw original first, then blend pixelated layer with intensity alpha
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.globalAlpha = intensity / 100;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, smallW, smallH, 0, 0, w, h);
    ctx.globalAlpha = 1;

    setResultUrl(canvas.toDataURL('image/png'));
  }, [originalUrl, pixelSize, intensity]);

  const downloadFormat = (fmt: 'png' | 'jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas || !originalUrl) return;
    const dataUrl = canvas.toDataURL(`image/${fmt}`, fmt === 'jpeg' ? 0.92 : undefined);
    downloadDataUrl(`pixelated.${fmt === 'jpeg' ? 'jpg' : 'png'}`, dataUrl);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <Upload className="w-4 h-4" />
          Upload Image
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" />
        </label>

        {originalUrl && (
          <>
            <button
              type="button"
              onClick={() => downloadFormat('png')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download PNG
            </button>
            <button
              type="button"
              onClick={() => downloadFormat('jpeg')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download JPG
            </button>
            <button
              type="button"
              onClick={() => {
                setOriginalUrl('');
                setResultUrl('');
                setDimensions(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Clear
            </button>
          </>
        )}
      </div>

      {error && (
        <p className="text-sm text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      <canvas ref={canvasRef} className="hidden" />

      {!originalUrl ? (
        <div className="py-16 px-6 text-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Upload a PNG, JPG, or WebP image to apply a browser-based pixelate mosaic effect.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Maximum file size: 15 MB · Images never leave your device.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <label htmlFor="px-size">Pixel Block Size</label>
                <span className="font-mono tabular-nums">{pixelSize}px</span>
              </div>
              <input
                id="px-size"
                type="range"
                min={2}
                max={64}
                value={pixelSize}
                onChange={(e) => setPixelSize(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <label htmlFor="px-int">Effect Blend</label>
                <span className="font-mono tabular-nums">{intensity}%</span>
              </div>
              <input
                id="px-int"
                type="range"
                min={10}
                max={100}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <label htmlFor="px-cmp">Before / After Split</label>
                <span className="font-mono tabular-nums">{compare}%</span>
              </div>
              <input
                id="px-cmp"
                type="range"
                min={0}
                max={100}
                value={compare}
                onChange={(e) => setCompare(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-blue-500"
              />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex items-center justify-center max-h-[540px]">
            <div className="relative inline-block max-w-full">
              {resultUrl && (
                <img
                  src={resultUrl}
                  alt="Pixelated result"
                  className="block max-w-full max-h-[520px] h-auto select-none"
                />
              )}
              <div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - compare}% 0 0)` }}
              >
                <img
                  src={originalUrl}
                  alt="Original image"
                  className="block max-w-full max-h-[520px] h-auto select-none"
                />
              </div>
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow pointer-events-none"
                style={{ left: `${compare}%` }}
              />
            </div>
          </div>

          {dimensions && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>Left: Original · Right: Pixelated</span>
              <span>
                {dimensions.w} × {dimensions.h} px
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
