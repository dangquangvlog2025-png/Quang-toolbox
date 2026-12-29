import { useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, Loader2, RotateCcw, Wand2 } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadDataUrl } from '../../utils/browser';
import { loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';

interface ScanPage {
  id: string;
  label: string;
  srcUrl: string;
  angle: number; // degrees (-15 to +15)
}

function detectSkewAngle(img: HTMLImageElement): number {
  const w = 240;
  const h = Math.max(60, Math.round((img.naturalHeight / img.naturalWidth) * w));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return 0;

  let bestAngle = 0;
  let bestScore = -1;

  for (let deg = -10; deg <= 10; deg += 0.5) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();

    const data = ctx.getImageData(0, 0, w, h).data;
    const rowDark = new Float64Array(h);
    for (let y = 0; y < h; y++) {
      let dark = 0;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        if (lum < 180) dark++;
      }
      rowDark[y] = dark;
    }
    // Maximize variance across row projections (sharpest horizontal text lines)
    let score = 0;
    for (let y = 1; y < h; y++) {
      const diff = rowDark[y] - rowDark[y - 1];
      score += diff * diff;
    }
    if (score > bestScore) {
      bestScore = score;
      bestAngle = deg;
    }
  }
  return Number(bestAngle.toFixed(1));
}

function renderRotatedDataUrl(srcUrl: string, angle: number): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const rad = (angle * Math.PI) / 180;
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      ctx.rotate(rad);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      resolve(canvas.toDataURL('image/png'));
    };
    img.src = srcUrl;
  });
}

export default function StraightenScans() {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (files: File[]) => {
    setBusy(true);
    setError('');
    try {
      const added: ScanPage[] = [];
      for (const f of files) {
        if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
          const doc = await loadPdfDocument(await f.arrayBuffer());
          for (let i = 1; i <= doc.numPages; i++) {
            const c = await renderPdfPageToCanvas(doc, i, 1.5);
            added.push({ id: `${f.name}-${i}-${Date.now()}`, label: `${f.name} (p.${i})`, srcUrl: c.toDataURL('image/png'), angle: 0 });
          }
          await doc.cleanup();
        } else if (f.type.startsWith('image/')) {
          const url = await new Promise<string>((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result));
            r.readAsDataURL(f);
          });
          added.push({ id: `${f.name}-${Date.now()}-${Math.random()}`, label: f.name, srcUrl: url, angle: 0 });
        }
      }
      if (added.length === 0) setError('Upload PNG/JPG images or a PDF containing scanned pages.');
      else {
        setPages((prev) => [...prev, ...added]);
        setActiveIdx(0);
      }
    } catch {
      setError('Failed to process uploaded scan file(s).');
    } finally {
      setBusy(false);
    }
  };

  const autoDetect = async () => {
    if (pages.length === 0) return;
    setBusy(true);
    try {
      const updated: ScanPage[] = [];
      for (const p of pages) {
        const angle = await new Promise<number>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(detectSkewAngle(img));
          img.src = p.srcUrl;
        });
        updated.push({ ...p, angle });
      }
      setPages(updated);
    } finally {
      setBusy(false);
    }
  };

  const exportImage = async () => {
    const p = pages[activeIdx];
    if (!p) return;
    const url = await renderRotatedDataUrl(p.srcUrl, p.angle);
    downloadDataUrl(`straightened-page-${activeIdx + 1}.png`, url);
  };

  const exportPdf = async () => {
    if (pages.length === 0) return;
    setBusy(true);
    try {
      const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
      for (let i = 0; i < pages.length; i++) {
        if (i > 0) pdf.addPage();
        const url = await renderRotatedDataUrl(pages[i].srcUrl, pages[i].angle);
        const props = pdf.getImageProperties(url);
        const maxW = 555;
        const maxH = 802;
        const ratio = Math.min(maxW / props.width, maxH / props.height);
        const w = props.width * ratio;
        const h = props.height * ratio;
        pdf.addImage(url, 'PNG', (595 - w) / 2, (842 - h) / 2, w, h);
      }
      pdf.save('straightened-scans.pdf');
    } finally {
      setBusy(false);
    }
  };

  const active = pages[activeIdx];

  return (
    <div className="space-y-6">
      {pages.length === 0 ? (
        <FileDropzone
          accept="image/png,image/jpeg,image/webp,application/pdf,.pdf"
          multiple
          label="Drop scanned images or a PDF here"
          hint="Auto-detect tilt angle and straighten multiple scanned pages"
          onFiles={handleFiles}
          disabled={busy}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={autoDetect} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer disabled:opacity-60">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              Auto-Detect Skew
            </button>
            <button type="button" onClick={exportImage} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer">
              <Download className="w-4 h-4" /> Export Page PNG
            </button>
            <button type="button" onClick={exportPdf} disabled={busy} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer">
              <Download className="w-4 h-4" /> Export All PDF
            </button>
            <button type="button" onClick={() => { setPages([]); setActiveIdx(0); }} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm cursor-pointer ml-auto">
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>

          {pages.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {pages.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveIdx(i)}
                  className={`px-3 py-1 text-xs font-mono rounded-md border cursor-pointer ${
                    i === activeIdx ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Page {i + 1} ({p.angle}°)
                </button>
              ))}
            </div>
          )}

          {active && (
            <div className="space-y-4">
              <div className="max-w-md space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                  <label htmlFor="sk-angle">Manual Rotation Angle</label>
                  <span className="font-mono tabular-nums">{active.angle.toFixed(1)}°</span>
                </div>
                <input
                  id="sk-angle"
                  type="range"
                  min={-15}
                  max={15}
                  step={0.1}
                  value={active.angle}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPages((prev) => prev.map((x, idx) => (idx === activeIdx ? { ...x, angle: val } : x)));
                  }}
                  className="w-full accent-slate-900 dark:accent-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-500">Before (Original)</span>
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex justify-center overflow-hidden">
                    <img src={active.srcUrl} alt="Original scan" className="max-h-96 object-contain" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-500">After ({active.angle.toFixed(1)}° straightened)</span>
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white flex justify-center overflow-hidden">
                    <img
                      src={active.srcUrl}
                      alt="Straightened scan"
                      className="max-h-96 object-contain transition-transform"
                      style={{ transform: `rotate(${active.angle}deg)` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
    </div>
  );
}
