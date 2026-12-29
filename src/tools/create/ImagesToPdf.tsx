import { useState } from 'react';
import { jsPDF } from 'jspdf';
import { ArrowDown, ArrowUp, Download, GripVertical, RotateCw, Trash2 } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';

interface ImgItem {
  id: string;
  name: string;
  url: string;
  rotation: number;
}

function rotateImageDataUrl(url: string, deg: number): Promise<string> {
  if (deg % 360 === 0) return Promise.resolve(url);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const swap = deg % 180 !== 0;
      c.width = swap ? img.naturalHeight : img.naturalWidth;
      c.height = swap ? img.naturalWidth : img.naturalHeight;
      const ctx = c.getContext('2d')!;
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      resolve(c.toDataURL('image/jpeg', 0.92));
    };
    img.src = url;
  });
}

export default function ImagesToPdf() {
  const [items, setItems] = useState<ImgItem[]>([]);
  const [pageSize, setPageSize] = useState<'a4' | 'letter' | 'custom'>('a4');
  const [customW, setCustomW] = useState(595);
  const [customH, setCustomH] = useState(842);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [margin, setMargin] = useState(24);
  const [fitMode, setFitMode] = useState<'fit' | 'fill'>('fit');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const onFiles = (files: File[]) => {
    files.filter((f) => f.type.startsWith('image/')).forEach((f) => {
      const r = new FileReader();
      r.onload = () => {
        setItems((prev) => [...prev, { id: `${f.name}-${Date.now()}-${Math.random()}`, name: f.name, url: String(r.result), rotation: 0 }]);
      };
      r.readAsDataURL(f);
    });
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((prev) => {
      const next = [...prev];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  };

  const buildPdf = async () => {
    if (items.length === 0) return;
    setBusy(true);
    try {
      const format = pageSize === 'custom' ? [customW, customH] : pageSize;
      const pdf = new jsPDF({ orientation, unit: 'pt', format });
      const pW = pdf.internal.pageSize.getWidth();
      const pH = pdf.internal.pageSize.getHeight();
      const innerW = Math.max(20, pW - margin * 2);
      const innerH = Math.max(20, pH - margin * 2);

      for (let i = 0; i < items.length; i++) {
        if (i > 0) pdf.addPage(format, orientation);
        const dataUrl = await rotateImageDataUrl(items[i].url, items[i].rotation);
        const props = pdf.getImageProperties(dataUrl);
        let drawW = innerW;
        let drawH = innerH;
        if (fitMode === 'fit') {
          const ratio = Math.min(innerW / props.width, innerH / props.height);
          drawW = props.width * ratio;
          drawH = props.height * ratio;
        }
        const x = (pW - drawW) / 2;
        const y = (pH - drawH) / 2;
        pdf.addImage(dataUrl, dataUrl.includes('image/png') ? 'PNG' : 'JPEG', x, y, drawW, drawH);
      }
      pdf.save('images.pdf');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        accept="image/png,image/jpeg,image/webp"
        multiple
        label="Drop images here or click to add"
        hint="PNG, JPG, WebP · Drag rows to reorder pages"
        onFiles={onFiles}
      />

      {items.length > 0 && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Page Size
              <select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'a4' | 'letter' | 'custom')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
                <option value="a4">A4</option>
                <option value="letter">Letter</option>
                <option value="custom">Custom (pt)</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Orientation
              <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Margin ({margin}pt)
              <input type="number" min={0} max={96} value={margin} onChange={(e) => setMargin(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm tabular-nums" />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Image Scaling
              <select value={fitMode} onChange={(e) => setFitMode(e.target.value as 'fit' | 'fill')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white">
                <option value="fit">Fit (Keep aspect)</option>
                <option value="fill">Fill page area</option>
              </select>
            </label>
          </div>

          {pageSize === 'custom' && (
            <div className="flex gap-3 max-w-xs">
              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                Width (pt)
                <input type="number" value={customW} onChange={(e) => setCustomW(Number(e.target.value) || 595)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm" />
              </label>
              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                Height (pt)
                <input type="number" value={customH} onChange={(e) => setCustomH(Number(e.target.value) || 842)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm" />
              </label>
            </div>
          )}

          <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {items.map((it, idx) => (
              <li
                key={it.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragIdx !== null) move(dragIdx, idx); setDragIdx(null); }}
                className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-slate-950"
              >
                <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
                <img src={it.url} alt={it.name} className="w-10 h-10 object-cover rounded border border-slate-200 dark:border-slate-700 shrink-0" style={{ transform: `rotate(${it.rotation}deg)` }} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{it.name}</div>
                  <div className="text-xs text-slate-500 font-mono">Page {idx + 1} · {it.rotation}°</div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => setItems((p) => p.map((x, i) => (i === idx ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))} aria-label="Rotate" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><RotateCw className="w-4 h-4" /></button>
                  <button type="button" onClick={() => move(idx, idx - 1)} disabled={idx === 0} aria-label="Move up" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" onClick={() => move(idx, idx + 1)} disabled={idx === items.length - 1} aria-label="Move down" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                  <button type="button" onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))} aria-label="Remove" className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              </li>
            ))}
          </ul>

          <button type="button" onClick={buildPdf} disabled={busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer disabled:opacity-60">
            <Download className="w-4 h-4" />
            {busy ? 'Generating PDF...' : `Create PDF (${items.length} ${items.length === 1 ? 'image' : 'images'})`}
          </button>
        </div>
      )}
    </div>
  );
}
