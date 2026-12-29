import { useState, useRef, useEffect, type ChangeEvent } from 'react';
import { Download, Send, Upload } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { downloadDataUrl } from '../../utils/browser';
import { addStudioAsset } from '../../utils/kdpStudioStore';
import { KdpCopyrightAttestation, KdpNextStepLink } from '../../components/kdp/KdpPrimitives';

interface DotPoint {
  x: number;
  y: number;
}

const MAX_BYTES = 10 * 1024 * 1024;

function extractDots(img: HTMLImageElement, targetCount: number, threshold: number): DotPoint[] {
  const sampleW = 160;
  const sampleH = Math.max(16, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * sampleW));
  const off = document.createElement('canvas');
  off.width = sampleW;
  off.height = sampleH;
  const ctx = off.getContext('2d');
  if (!ctx) return [];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sampleW, sampleH);
  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  // Sobel-like edge detection
  const edges: { x: number; y: number; mag: number }[] = [];
  const lum = (x: number, y: number) => {
    const idx = (y * sampleW + x) * 4;
    return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  };

  for (let y = 2; y < sampleH - 2; y += 2) {
    for (let x = 2; x < sampleW - 2; x += 2) {
      const gx = lum(x + 1, y) - lum(x - 1, y);
      const gy = lum(x, y + 1) - lum(x, y - 1);
      const mag = Math.hypot(gx, gy);
      if (mag > threshold) {
        edges.push({ x: x / sampleW, y: y / sampleH, mag });
      }
    }
  }

  edges.sort((a, b) => b.mag - a.mag);

  // Greedy spaced selection so dots don't clump
  const selected: DotPoint[] = [];
  const minDist = Math.max(0.025, 0.45 / Math.sqrt(targetCount));
  for (const cand of edges) {
    if (selected.length >= targetCount) break;
    if (selected.every((s) => Math.hypot(s.x - cand.x, s.y - cand.y) >= minDist)) {
      selected.push({ x: cand.x, y: cand.y });
    }
  }

  if (selected.length < 3) return selected;

  // Nearest-neighbor ordering for smooth dot-to-dot path
  const ordered: DotPoint[] = [selected[0]];
  const remaining = selected.slice(1);
  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = Math.hypot(remaining[i].x - last.x, remaining[i].y - last.y);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }
  return ordered;
}

export default function PictureDotToDot() {
  const [imgSrc, setImgSrc] = useState('');
  const [dotCount, setDotCount] = useState(40);
  const [threshold, setThreshold] = useState(40);
  const [showLines, setShowLines] = useState(false);
  const [error, setError] = useState('');
  const [dots, setDots] = useState<DotPoint[]>([]);
  const [attested, setAttested] = useState(true);
  const [sentNote, setSentNote] = useState('');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    if (!attested) {
      setError('Please confirm the copyright attestation before uploading an image.');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Upload a valid PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image exceeds the 10 MB limit.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onerror = () => setError('Could not read the uploaded image file.');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => setError('Could not decode the uploaded image.');
      img.onload = () => {
        imgRef.current = img;
        setImgSrc(String(reader.result));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  useEffect(() => {
    if (!imgRef.current || !imgSrc) return;
    setDots(extractDots(imgRef.current, dotCount, threshold));
  }, [imgSrc, dotCount, threshold]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgRef.current) return;
    const width = 900;
    const height = Math.round((imgRef.current.naturalHeight / imgRef.current.naturalWidth) * width);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (showLines && dots.length > 1) {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      dots.forEach((p, idx) => {
        const px = p.x * (width - 60) + 30;
        const py = p.y * (height - 60) + 30;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    dots.forEach((p, idx) => {
      const px = p.x * (width - 60) + 30;
      const py = p.y * (height - 60) + 30;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '600 13px sans-serif';
      ctx.fillText(String(idx + 1), px + 8, py - 6);
    });
  }, [dots, showLines]);

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    downloadDataUrl('dot-to-dot.png', canvas.toDataURL('image/png'));
  };

  const exportPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
    pdf.setFontSize(16);
    pdf.text('Connect the Dots', 40, 48);
    const ratio = canvas.height / canvas.width;
    const w = 532;
    const h = Math.min(680, w * ratio);
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 40, 70, w, h);
    pdf.save('dot-to-dot-activity.pdf');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <Upload className="w-4 h-4" />
          Upload Silhouette / Photo
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFile} className="hidden" />
        </label>
        {imgSrc && (
          <>
            <button
              type="button"
              onClick={exportPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download PNG
            </button>
            <button
              type="button"
              onClick={exportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
            <button
              type="button"
              onClick={() => {
                if (!canvasRef.current) return;
                addStudioAsset({
                  sourceTool: 'Picture Dot To Dot',
                  title: `Dot-to-Dot (${dots.length} dots)`,
                  kind: 'activity',
                  dataUrl: canvasRef.current.toDataURL('image/png'),
                });
                setSentNote('Dot-to-Dot sheet queued for Activity Book Generator.');
                setTimeout(() => setSentNote(''), 3000);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-sm font-medium cursor-pointer"
            >
              <Send className="w-4 h-4" /> Send to Activity Book
            </button>
          </>
        )}
      </div>

      <KdpCopyrightAttestation checked={attested} onChange={setAttested} />
      {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      {!imgSrc ? (
        <div className="py-16 px-6 text-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Upload a high-contrast image or simple illustration to convert it into a numbered connect-the-dots sheet.
          </p>
          <p className="text-xs text-slate-500 mt-1">Max 10 MB · Best results with clear silhouettes on plain backgrounds.</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <label htmlFor="dtd-count">Number of Dots</label>
                <span className="font-mono tabular-nums">{dotCount} (placed {dots.length})</span>
              </div>
              <input id="dtd-count" type="range" min={10} max={120} value={dotCount} onChange={(e) => setDotCount(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <label htmlFor="dtd-thresh">Edge Threshold</label>
                <span className="font-mono tabular-nums">{threshold}</span>
              </div>
              <input id="dtd-thresh" type="range" min={15} max={120} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
            </div>
            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input type="checkbox" checked={showLines} onChange={(e) => setShowLines(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
              <span className="text-sm text-slate-700 dark:text-slate-200">Show guide lines</span>
            </label>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white overflow-x-auto flex justify-center">
            <canvas ref={canvasRef} className="max-w-full h-auto" />
          </div>
        </div>
      )}

      <KdpNextStepLink label="Open Activity Book Generator" to="/tool/activity-book-generator" />
    </div>
  );
}
