import { useState, useEffect, useRef, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { Download, ArrowLeft, ArrowRight, Trash2, ZoomIn, LayoutPanelTop } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadDataUrl } from '../../utils/browser';

type CollageLayoutId = '2-side' | '2-stack' | '3-cols' | '1-2-featured' | '4-grid' | '6-grid';
type CanvasPresetId = 'square' | 'landscape' | 'portrait' | 'a4';

interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CollageImage {
  id: string;
  name: string;
  url: string;
  img: HTMLImageElement;
  zoom: number;
}

const LAYOUTS: { id: CollageLayoutId; label: string; slots: number }[] = [
  { id: '2-side', label: '2 Side-by-Side', slots: 2 },
  { id: '2-stack', label: '2 Stacked', slots: 2 },
  { id: '3-cols', label: '3 Columns', slots: 3 },
  { id: '1-2-featured', label: '1 + 2 Featured', slots: 3 },
  { id: '4-grid', label: '2×2 Grid', slots: 4 },
  { id: '6-grid', label: '3×2 Grid', slots: 6 },
];

const CANVAS_PRESETS: Record<CanvasPresetId, { label: string; w: number; h: number }> = {
  square: { label: 'Square (1200×1200)', w: 1200, h: 1200 },
  landscape: { label: 'Landscape (1600×1000)', w: 1600, h: 1000 },
  portrait: { label: 'Portrait (1000×1400)', w: 1000, h: 1400 },
  a4: { label: 'A4 (1240×1754)', w: 1240, h: 1754 },
};

function computeSlots(layout: CollageLayoutId, cw: number, ch: number, gap: number): SlotRect[] {
  const iw = cw - gap * 2;
  const ih = ch - gap * 2;
  switch (layout) {
    case '2-side': {
      const w = (iw - gap) / 2;
      return [
        { x: gap, y: gap, w, h: ih },
        { x: gap + w + gap, y: gap, w, h: ih },
      ];
    }
    case '2-stack': {
      const h = (ih - gap) / 2;
      return [
        { x: gap, y: gap, w: iw, h },
        { x: gap, y: gap + h + gap, w: iw, h },
      ];
    }
    case '3-cols': {
      const w = (iw - gap * 2) / 3;
      return [0, 1, 2].map((i) => ({ x: gap + i * (w + gap), y: gap, w, h: ih }));
    }
    case '1-2-featured': {
      const lw = (iw - gap) * 0.6;
      const rw = iw - gap - lw;
      const rh = (ih - gap) / 2;
      return [
        { x: gap, y: gap, w: lw, h: ih },
        { x: gap + lw + gap, y: gap, w: rw, h: rh },
        { x: gap + lw + gap, y: gap + rh + gap, w: rw, h: rh },
      ];
    }
    case '4-grid': {
      const w = (iw - gap) / 2;
      const h = (ih - gap) / 2;
      return [
        { x: gap, y: gap, w, h },
        { x: gap + w + gap, y: gap, w, h },
        { x: gap, y: gap + h + gap, w, h },
        { x: gap + w + gap, y: gap + h + gap, w, h },
      ];
    }
    case '6-grid': {
      const w = (iw - gap * 2) / 3;
      const h = (ih - gap) / 2;
      const rects: SlotRect[] = [];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          rects.push({ x: gap + c * (w + gap), y: gap + r * (h + gap), w, h });
        }
      }
      return rects;
    }
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export default function CreatePhotoCollage() {
  const [layout, setLayout] = useState<CollageLayoutId>('4-grid');
  const [canvasPreset, setCanvasPreset] = useState<CanvasPresetId>('square');
  const [images, setImages] = useState<CollageImage[]>([]);
  const [gap, setGap] = useState(24);
  const [radius, setRadius] = useState(16);
  const [borderWidth, setBorderWidth] = useState(0);
  const [borderColor, setBorderColor] = useState('#e2e8f0');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const urlsRef = useRef<string[]>([]);

  const layoutMeta = useMemo(
    () => LAYOUTS.find((l) => l.id === layout) || LAYOUTS[4],
    [layout]
  );

  useEffect(() => {
    return () => {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handleFiles = async (files: File[]) => {
    setError('');
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setError('Please upload valid image files (PNG, JPG, WebP).');
      return;
    }

    const loaded: CollageImage[] = [];
    for (const file of valid) {
      const url = URL.createObjectURL(file);
      urlsRef.current.push(url);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Failed to load image'));
          el.src = url;
        });
        loaded.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          url,
          img,
          zoom: 1,
        });
      } catch {
        URL.revokeObjectURL(url);
      }
    }

    if (loaded.length > 0) {
      setImages((prev) => [...prev, ...loaded]);
      if (selectedIdx === null) setSelectedIdx(0);
    } else {
      setError('Could not read the selected image files.');
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const preset = CANVAS_PRESETS[canvasPreset];
    canvas.width = preset.w;
    canvas.height = preset.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, preset.w, preset.h);

    const slots = computeSlots(layout, preset.w, preset.h, gap);
    slots.forEach((slot, idx) => {
      const item = images[idx];
      ctx.save();
      drawRoundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
      ctx.clip();

      if (item) {
        const scale = Math.max(slot.w / item.img.width, slot.h / item.img.height) * item.zoom;
        const dw = item.img.width * scale;
        const dh = item.img.height * scale;
        const dx = slot.x + (slot.w - dw) / 2;
        const dy = slot.y + (slot.h - dh) / 2;
        ctx.drawImage(item.img, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 28px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Slot ${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2);
      }
      ctx.restore();

      if (borderWidth > 0) {
        ctx.save();
        drawRoundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
        ctx.lineWidth = borderWidth;
        ctx.strokeStyle = borderColor;
        ctx.stroke();
        ctx.restore();
      }
    });
  }, [layout, canvasPreset, images, gap, radius, borderWidth, borderColor, bgColor]);

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setSelectedIdx(target);
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const item = prev[idx];
      if (item) URL.revokeObjectURL(item.url);
      return prev.filter((_, i) => i !== idx);
    });
    setSelectedIdx((cur) => (cur === idx ? null : cur !== null && cur > idx ? cur - 1 : cur));
  };

  const updateZoom = (idx: number, zoom: number) => {
    setImages((prev) => prev.map((it, i) => (i === idx ? { ...it, zoom } : it)));
  };

  const exportImage = (format: 'png' | 'jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL(`image/${format}`, 0.92);
    downloadDataUrl(`photo-collage.${format === 'jpeg' ? 'jpg' : 'png'}`, dataUrl);
  };

  const exportPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const preset = CANVAS_PRESETS[canvasPreset];
    const orientation = preset.w >= preset.h ? 'landscape' : 'portrait';
    const pdf = new jsPDF({
      orientation,
      unit: 'px',
      format: [preset.w, preset.h],
    });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, preset.w, preset.h);
    pdf.save('photo-collage.pdf');
  };

  const activeItem = selectedIdx !== null ? images[selectedIdx] : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <FileDropzone
            accept="image/*"
            multiple
            label="Add photos to your collage"
            hint={`Upload up to ${layoutMeta.slots} or more images (processed locally)`}
            onFiles={handleFiles}
          />
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              <LayoutPanelTop className="w-3.5 h-3.5" /> Layout Preset
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                    layout === l.id
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400 col-span-2">
              Canvas Size
              <select
                value={canvasPreset}
                onChange={(e) => setCanvasPreset(e.target.value as CanvasPresetId)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
              >
                {Object.entries(CANVAS_PRESETS).map(([id, p]) => (
                  <option key={id} value={id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Spacing ({gap}px)
              <input
                type="range"
                min={0}
                max={64}
                value={gap}
                onChange={(e) => setGap(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-blue-500"
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Corner Radius ({radius}px)
              <input
                type="range"
                min={0}
                max={64}
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-blue-500"
              />
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Border Width ({borderWidth}px)
              <input
                type="range"
                min={0}
                max={20}
                value={borderWidth}
                onChange={(e) => setBorderWidth(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-blue-500"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                BG
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-full h-9 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                Border
                <input
                  type="color"
                  value={borderColor}
                  onChange={(e) => setBorderColor(e.target.value)}
                  className="w-full h-9 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
                />
              </label>
            </div>
          </div>

          {images.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Uploaded Photos ({images.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    images.forEach((im) => URL.revokeObjectURL(im.url));
                    setImages([]);
                    setSelectedIdx(null);
                  }}
                  className="text-xs text-rose-600 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {images.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`relative aspect-square rounded-lg overflow-hidden border-2 cursor-pointer ${
                      selectedIdx === idx
                        ? 'border-blue-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-[10px] font-semibold text-white tabular-nums">
                      {idx + 1}
                    </span>
                  </button>
                ))}
              </div>

              {activeItem && selectedIdx !== null && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                      Slot {selectedIdx + 1}: {activeItem.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={selectedIdx === 0}
                        onClick={() => moveImage(selectedIdx, -1)}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                        title="Move left"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={selectedIdx === images.length - 1}
                        onClick={() => moveImage(selectedIdx, 1)}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                        title="Move right"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(selectedIdx)}
                        className="p-1.5 rounded border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums w-12">{activeItem.zoom.toFixed(1)}×</span>
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.1}
                      value={activeItem.zoom}
                      onChange={(e) => updateZoom(selectedIdx, Number(e.target.value))}
                      className="flex-1 accent-slate-900 dark:accent-blue-500"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[540px] w-auto h-auto rounded-lg shadow-sm bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-2 justify-end">
            <button
              type="button"
              disabled={images.length === 0}
              onClick={() => exportImage('png')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export PNG
            </button>
            <button
              type="button"
              disabled={images.length === 0}
              onClick={() => exportImage('jpeg')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export JPG
            </button>
            <button
              type="button"
              disabled={images.length === 0}
              onClick={exportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
