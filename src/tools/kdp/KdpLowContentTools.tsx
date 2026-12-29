import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Layers,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { KDP_TRIM_SIZES } from '../../data/kdpSpecs';
import { buildTrimmedPdfFromPages, type TrimPdfPageInput } from '../../utils/kdpGenerators';
import {
  addStudioAsset,
  getStudioAssets,
  getStudioProject,
  setStudioInteriorPdf,
  subscribeStudioProject,
  updateStudioProject,
  type StudioAssetPage,
} from '../../utils/kdpStudioStore';
import { downloadBlob, downloadDataUrl } from '../../utils/browser';
import {
  KdpComplianceNotice,
  KdpCopyrightAttestation,
  KdpError,
  KdpNextStepLink,
  KdpWarning,
  kdpInputClass,
  kdpLabelClass,
} from '../../components/kdp/KdpPrimitives';

const CANVAS_SCALE_DPI = 220; // Fast crisp browser canvas scale (scales cleanly to trim inches in PDF)

// ============================================================================
// 15. LINED PAPER GENERATOR
// ============================================================================

type LineStyleId = 'college-ruled' | 'wide-ruled' | 'cornell-notes' | 'handwriting' | 'music-staff';

function renderLinedPaperCanvas(opts: {
  widthIn: number;
  heightIn: number;
  style: LineStyleId;
  spacingMm: number;
  lineColor: string;
  thicknessPx: number;
  marginLine: boolean;
}): HTMLCanvasElement {
  const dpi = CANVAS_SCALE_DPI;
  const w = Math.round(opts.widthIn * dpi);
  const h = Math.round(opts.heightIn * dpi);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const pxPerMm = dpi / 25.4;
  const spacingPx = Math.max(8, opts.spacingMm * pxPerMm);
  const padX = 0.55 * dpi;
  const topY = 0.7 * dpi;
  const botY = h - 0.55 * dpi;

  ctx.strokeStyle = opts.lineColor;
  ctx.lineWidth = Math.max(1, opts.thicknessPx);

  if (opts.style === 'music-staff') {
    const staffGap = Math.max(5, spacingPx * 0.45);
    let y = topY;
    while (y + staffGap * 4 < botY) {
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(padX, y + i * staffGap);
        ctx.lineTo(w - padX, y + i * staffGap);
        ctx.stroke();
      }
      y += staffGap * 8.5;
    }
    return canvas;
  }

  if (opts.style === 'handwriting') {
    const rowH = Math.max(16, spacingPx * 1.8);
    for (let y = topY; y + rowH < botY; y += rowH * 1.45) {
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(w - padX, y);
      ctx.moveTo(padX, y + rowH);
      ctx.lineTo(w - padX, y + rowH);
      ctx.stroke();

      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(padX, y + rowH / 2);
      ctx.lineTo(w - padX, y + rowH / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    return canvas;
  }

  const cornellEnd = h - 1.5 * dpi;
  const stopY = opts.style === 'cornell-notes' ? cornellEnd : botY;
  const leftRuleStart = opts.style === 'cornell-notes' ? padX : padX;

  for (let y = topY; y <= stopY; y += spacingPx) {
    ctx.beginPath();
    ctx.moveTo(leftRuleStart, y);
    ctx.lineTo(w - padX, y);
    ctx.stroke();
  }

  if (opts.style === 'cornell-notes') {
    const cueX = padX + (w - padX * 2) * 0.3;
    ctx.lineWidth = Math.max(1.5, opts.thicknessPx * 1.5);
    ctx.beginPath();
    ctx.moveTo(cueX, topY - spacingPx * 0.6);
    ctx.lineTo(cueX, cornellEnd);
    ctx.moveTo(padX, cornellEnd);
    ctx.lineTo(w - padX, cornellEnd);
    ctx.stroke();
    ctx.fillStyle = opts.lineColor;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('CUES', padX, topY - spacingPx);
    ctx.fillText('NOTES', cueX + 16, topY - spacingPx);
    ctx.fillText('SUMMARY', padX, cornellEnd + 28);
  } else if (opts.marginLine) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(1.2, opts.thicknessPx);
    ctx.beginPath();
    ctx.moveTo(padX + 0.45 * dpi, 0.35 * dpi);
    ctx.lineTo(padX + 0.45 * dpi, h - 0.35 * dpi);
    ctx.stroke();
  }

  return canvas;
}

export function LinedPaperGeneratorTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [trimId, setTrimId] = useState(studio.trimId || '6x9');
  const [widthIn, setWidthIn] = useState(studio.trimWidthIn);
  const [heightIn, setHeightIn] = useState(studio.trimHeightIn);
  const [style, setStyle] = useState<LineStyleId>('college-ruled');
  const [spacingMm, setSpacingMm] = useState(7.1);
  const [lineColor, setLineColor] = useState('#64748b');
  const [thicknessPx, setThicknessPx] = useState(1.5);
  const [marginLine, setMarginLine] = useState(true);
  const [pageCount, setPageCount] = useState(100);
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const safePageCount = Math.max(1, Math.min(300, Number.isFinite(pageCount) ? Math.round(pageCount) : 1));

  const applyStyle = (s: LineStyleId) => {
    setStyle(s);
    if (s === 'college-ruled') setSpacingMm(7.1);
    else if (s === 'wide-ruled') setSpacingMm(8.7);
    else if (s === 'handwriting') setSpacingMm(9.5);
  };

  useEffect(() => {
    const rendered = renderLinedPaperCanvas({ widthIn, heightIn, style, spacingMm, lineColor, thicknessPx, marginLine });
    const target = previewRef.current;
    if (!target) return;
    target.width = rendered.width;
    target.height = rendered.height;
    target.getContext('2d')?.drawImage(rendered, 0, 0);
  }, [widthIn, heightIn, style, spacingMm, lineColor, thicknessPx, marginLine]);

  const exportPng = () => {
    const c = renderLinedPaperCanvas({ widthIn, heightIn, style, spacingMm, lineColor, thicknessPx, marginLine });
    downloadDataUrl(`kdp-lined-${style}-${widthIn}x${heightIn}.png`, c.toDataURL('image/png'));
  };

  const exportPdf = async () => {
    setBusy(true);
    setProgress({ done: 0, total: safePageCount });
    try {
      const c = renderLinedPaperCanvas({ widthIn, heightIn, style, spacingMm, lineColor, thicknessPx, marginLine });
      const dataUrl = c.toDataURL('image/png');
      const pages: TrimPdfPageInput[] = Array.from({ length: safePageCount }, () => ({
        kind: 'image',
        imageDataUrl: dataUrl,
      }));
      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn,
        heightIn,
        marginIn: 0,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const fname = `kdp-lined-${style}-${pages.length}p.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote(`Exported ${fname} and queued in Studio Preflight Checker.`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const sendToInteriorBuilder = () => {
    const c = renderLinedPaperCanvas({ widthIn, heightIn, style, spacingMm, lineColor, thicknessPx, marginLine });
    addStudioAsset({
      sourceTool: 'Lined Paper Generator',
      title: `Lined (${style}) ${widthIn}×${heightIn}"`,
      kind: 'low-content',
      dataUrl: c.toDataURL('image/png'),
    });
    setSentNote('Template page added to Studio Queue for Interior PDF Builder.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="lp-trim" className={kdpLabelClass}>Page Trim Size</label>
          <select
            id="lp-trim"
            value={trimId}
            onChange={(e) => {
              setTrimId(e.target.value);
              const f = KDP_TRIM_SIZES.find((t) => t.id === e.target.value);
              if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="lp-style" className={kdpLabelClass}>Line Style</label>
          <select id="lp-style" value={style} onChange={(e) => applyStyle(e.target.value as LineStyleId)} className={kdpInputClass}>
            <option value="college-ruled">College Ruled (7.1 mm)</option>
            <option value="wide-ruled">Wide Ruled (8.7 mm)</option>
            <option value="cornell-notes">Cornell Study Notes</option>
            <option value="handwriting">Primary Handwriting (Dashed Midline)</option>
            <option value="music-staff">Sheet Music Staves</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="lp-space" className={kdpLabelClass}>Line Spacing ({spacingMm} mm)</label>
            <input id="lp-space" type="range" min={4} max={16} step={0.1} value={spacingMm} onChange={(e) => setSpacingMm(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>
          <div className="space-y-1">
            <label htmlFor="lp-thick" className={kdpLabelClass}>Line Thickness ({thicknessPx}px)</label>
            <input id="lp-thick" type="range" min={0.75} max={4} step={0.25} value={thicknessPx} onChange={(e) => setThicknessPx(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="lp-color" className={kdpLabelClass}>Line Color</label>
            <input id="lp-color" type="color" value={lineColor} onChange={(e) => setLineColor(e.target.value)} className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer" />
          </div>
          <div className="space-y-1">
            <label htmlFor="lp-pages" className={kdpLabelClass}>PDF Pages (1–300)</label>
            <input id="lp-pages" type="number" min={1} max={300} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value) || 1)} className={`${kdpInputClass} font-mono`} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input type="checkbox" checked={marginLine} onChange={(e) => setMarginLine(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Show vertical left margin rule
        </label>

        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={exportPng} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-slate-800 disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {progress ? `Building ${progress.done}/${progress.total}...` : `Export ${safePageCount}-Page PDF`}
          </button>
          <button type="button" onClick={sendToInteriorBuilder} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Interior Builder
          </button>
        </div>

        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Open Interior PDF Builder" to="/tool/kdp-interior-pdf-builder" />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={previewRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 16. DOT GRID GENERATOR
// ============================================================================

type DotGridStyle = 'square' | 'isometric' | 'crosshair';

function renderDotGridCanvas(opts: {
  widthIn: number;
  heightIn: number;
  spacingMm: number;
  dotRadiusPx: number;
  style: DotGridStyle;
  color: string;
}): HTMLCanvasElement {
  const dpi = CANVAS_SCALE_DPI;
  const w = Math.round(opts.widthIn * dpi);
  const h = Math.round(opts.heightIn * dpi);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const pxPerMm = dpi / 25.4;
  const sp = Math.max(8, opts.spacingMm * pxPerMm);
  const margin = 0.45 * dpi;
  ctx.fillStyle = opts.color;
  ctx.strokeStyle = opts.color;
  ctx.lineWidth = Math.max(1, opts.dotRadiusPx * 0.7);

  let rowIdx = 0;
  const stepY = opts.style === 'isometric' ? sp * 0.866 : sp;
  for (let y = margin; y <= h - margin; y += stepY) {
    const offset = opts.style === 'isometric' && rowIdx % 2 === 1 ? sp / 2 : 0;
    for (let x = margin + offset; x <= w - margin; x += sp) {
      if (opts.style === 'crosshair') {
        const arm = Math.max(2.5, opts.dotRadiusPx * 2);
        ctx.beginPath();
        ctx.moveTo(x - arm, y);
        ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, opts.dotRadiusPx, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    rowIdx++;
  }
  return canvas;
}

export function DotGridGeneratorTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [widthIn, setWidthIn] = useState(studio.trimWidthIn);
  const [heightIn, setHeightIn] = useState(studio.trimHeightIn);
  const [spacingMm, setSpacingMm] = useState(5);
  const [dotRadiusPx, setDotRadiusPx] = useState(1.8);
  const [style, setStyle] = useState<DotGridStyle>('square');
  const [color, setColor] = useState('#64748b');
  const [pageCount, setPageCount] = useState(100);
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const safePageCount = Math.max(1, Math.min(300, Number.isFinite(pageCount) ? Math.round(pageCount) : 1));

  useEffect(() => {
    const c = renderDotGridCanvas({ widthIn, heightIn, spacingMm, dotRadiusPx, style, color });
    const t = previewRef.current;
    if (!t) return;
    t.width = c.width;
    t.height = c.height;
    t.getContext('2d')?.drawImage(c, 0, 0);
  }, [widthIn, heightIn, spacingMm, dotRadiusPx, style, color]);

  const exportPdf = async () => {
    setBusy(true);
    setProgress({ done: 0, total: safePageCount });
    try {
      const c = renderDotGridCanvas({ widthIn, heightIn, spacingMm, dotRadiusPx, style, color });
      const dataUrl = c.toDataURL('image/png');
      const pages: TrimPdfPageInput[] = Array.from({ length: safePageCount }, () => ({
        kind: 'image',
        imageDataUrl: dataUrl,
      }));
      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn,
        heightIn,
        marginIn: 0,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const fname = `kdp-dot-grid-${spacingMm}mm-${pages.length}p.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote(`Exported ${fname} and queued in Studio Preflight Checker.`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const sendToInteriorBuilder = () => {
    const c = renderDotGridCanvas({ widthIn, heightIn, spacingMm, dotRadiusPx, style, color });
    addStudioAsset({
      sourceTool: 'Dot Grid Generator',
      title: `Dot Grid (${spacingMm}mm ${style})`,
      kind: 'low-content',
      dataUrl: c.toDataURL('image/png'),
    });
    setSentNote('Dot grid page queued for Interior PDF Builder.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="dg-trim" className={kdpLabelClass}>Trim Size</label>
          <select
            id="dg-trim"
            value={`${widthIn}x${heightIn}`}
            onChange={(e) => {
              const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="dg-style" className={kdpLabelClass}>Grid Style</label>
          <select id="dg-style" value={style} onChange={(e) => setStyle(e.target.value as DotGridStyle)} className={kdpInputClass}>
            <option value="square">Square Bullet Journal Grid</option>
            <option value="isometric">Isometric 3D Sketch Grid</option>
            <option value="crosshair">Engineering Crosshair Plus Grid</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="dg-space" className={kdpLabelClass}>Dot Spacing ({spacingMm} mm)</label>
            <input id="dg-space" type="range" min={3} max={15} step={0.5} value={spacingMm} onChange={(e) => setSpacingMm(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>
          <div className="space-y-1">
            <label htmlFor="dg-size" className={kdpLabelClass}>Dot Radius ({dotRadiusPx} px)</label>
            <input id="dg-size" type="range" min={1} max={4.5} step={0.2} value={dotRadiusPx} onChange={(e) => setDotRadiusPx(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="dg-color" className={kdpLabelClass}>Dot Color</label>
            <input id="dg-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer" />
          </div>
          <div className="space-y-1">
            <label htmlFor="dg-pages" className={kdpLabelClass}>PDF Pages (1–300)</label>
            <input id="dg-pages" type="number" min={1} max={300} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value) || 1)} className={`${kdpInputClass} font-mono`} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => downloadDataUrl(`dot-grid-${spacingMm}mm.png`, renderDotGridCanvas({ widthIn, heightIn, spacingMm, dotRadiusPx, style, color }).toDataURL('image/png'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {progress ? `Building ${progress.done}/${progress.total}...` : `Export ${safePageCount}-Page PDF`}
          </button>
          <button type="button" onClick={sendToInteriorBuilder} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Interior Builder
          </button>
        </div>

        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Open Interior PDF Builder" to="/tool/kdp-interior-pdf-builder" />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={previewRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 17. PLANNER & JOURNAL GENERATOR
// ============================================================================

type PlannerType =
  | 'daily-planner'
  | 'weekly-planner'
  | 'monthly-planner'
  | 'habit-tracker'
  | 'goal-tracker'
  | 'budget-planner'
  | 'gratitude-journal';

function renderPlannerCanvas(opts: {
  widthIn: number;
  heightIn: number;
  type: PlannerType;
  headerTitle: string;
  accentColor: string;
}): HTMLCanvasElement {
  const dpi = CANVAS_SCALE_DPI;
  const w = Math.round(opts.widthIn * dpi);
  const h = Math.round(opts.heightIn * dpi);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const m = 0.55 * dpi;
  const innerW = w - m * 2;
  const topY = m;

  // Header Bar
  ctx.fillStyle = opts.accentColor;
  ctx.fillRect(m, topY, innerW, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(opts.headerTitle.toUpperCase(), m + 18, topY + 37);

  ctx.strokeStyle = '#94a3b8';
  ctx.fillStyle = '#0f172a';
  ctx.lineWidth = 1.4;

  const bodyTop = topY + 78;
  const bodyH = h - bodyTop - m;

  const drawBox = (x: number, y: number, bw: number, bh: number, title: string, lines = 0) => {
    ctx.strokeStyle = opts.accentColor;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, bw, bh);
    ctx.fillStyle = opts.accentColor;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(title, x + 12, y + 26);
    if (lines > 0) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.1;
      const step = (bh - 42) / lines;
      for (let i = 1; i <= lines; i++) {
        const ly = y + 36 + i * step;
        ctx.beginPath();
        ctx.moveTo(x + 12, ly);
        ctx.lineTo(x + bw - 12, ly);
        ctx.stroke();
      }
    }
  };

  if (opts.type === 'daily-planner') {
    const colW = (innerW - 18) / 2;
    drawBox(m, bodyTop, colW, bodyH * 0.65, 'HOURLY SCHEDULE (6 AM – 9 PM)', 14);
    drawBox(m + colW + 18, bodyTop, colW, bodyH * 0.35, 'TOP 3 PRIORITIES', 4);
    drawBox(m + colW + 18, bodyTop + bodyH * 0.37, colW, bodyH * 0.28, 'TO-DO CHECKLIST', 5);
    drawBox(m, bodyTop + bodyH * 0.67, innerW, bodyH * 0.33, 'DAILY NOTES & REFLECTION', 5);
  } else if (opts.type === 'weekly-planner') {
    const days = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY', 'WEEKLY GOALS'];
    const cw = (innerW - 16) / 2;
    const ch = (bodyH - 48) / 4;
    days.forEach((d, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      drawBox(m + col * (cw + 16), bodyTop + row * (ch + 16), cw, ch, d, 4);
    });
  } else if (opts.type === 'monthly-planner') {
    const cols = 7;
    const rows = 5;
    const cw = innerW / cols;
    const ch = (bodyH - 32) / rows;
    const names = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = opts.accentColor;
    names.forEach((n, c) => ctx.fillText(n, m + c * cw + 8, bodyTop + 20));
    ctx.strokeStyle = '#94a3b8';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.strokeRect(m + c * cw, bodyTop + 30 + r * ch, cw, ch);
      }
    }
  } else if (opts.type === 'habit-tracker') {
    const rows = 14;
    const rowH = bodyH / (rows + 1);
    const labelW = innerW * 0.32;
    const dayW = (innerW - labelW) / 31;
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('HABIT', m + 8, bodyTop + 22);
    for (let d = 1; d <= 31; d++) {
      ctx.font = '11px monospace';
      ctx.fillText(String(d), m + labelW + (d - 1) * dayW + 3, bodyTop + 22);
    }
    ctx.strokeStyle = '#cbd5e1';
    for (let r = 1; r <= rows; r++) {
      const ry = bodyTop + r * rowH;
      ctx.strokeRect(m, ry, labelW, rowH);
      for (let d = 0; d < 31; d++) ctx.strokeRect(m + labelW + d * dayW, ry, dayW, rowH);
    }
  } else if (opts.type === 'goal-tracker') {
    drawBox(m, bodyTop, innerW, bodyH * 0.25, 'PRIMARY GOAL & TARGET DATE', 3);
    drawBox(m, bodyTop + bodyH * 0.27, innerW, bodyH * 0.25, 'WHY THIS MATTERS', 3);
    drawBox(m, bodyTop + bodyH * 0.54, innerW, bodyH * 0.46, 'ACTION MILESTONES & DEADLINES', 7);
  } else if (opts.type === 'budget-planner') {
    drawBox(m, bodyTop, innerW, bodyH * 0.28, 'MONTHLY INCOME SOURCES', 4);
    drawBox(m, bodyTop + bodyH * 0.3, innerW, bodyH * 0.44, 'EXPENSE LOG (DATE · ITEM · BUDGET · ACTUAL)', 8);
    drawBox(m, bodyTop + bodyH * 0.76, innerW, bodyH * 0.24, 'SAVINGS & NET BALANCE SUMMARY', 3);
  } else {
    drawBox(m, bodyTop, innerW, bodyH * 0.32, 'TODAY I AM GRATEFUL FOR...', 5);
    drawBox(m, bodyTop + bodyH * 0.34, innerW, bodyH * 0.32, 'WHAT WOULD MAKE TODAY GREAT?', 5);
    drawBox(m, bodyTop + bodyH * 0.68, innerW, bodyH * 0.32, 'EVENING WINS & POSITIVE AFFIRMATIONS', 5);
  }

  return canvas;
}

const PLANNER_LABELS: Record<PlannerType, string> = {
  'daily-planner': 'Daily Planner',
  'weekly-planner': 'Weekly Planner',
  'monthly-planner': 'Monthly Calendar Grid',
  'habit-tracker': '31-Day Habit Tracker',
  'goal-tracker': 'Goal & Milestone Tracker',
  'budget-planner': 'Monthly Budget Planner',
  'gratitude-journal': 'Gratitude Journal',
};

export function PlannerJournalGeneratorTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [type, setType] = useState<PlannerType>('daily-planner');
  const [widthIn, setWidthIn] = useState(studio.trimWidthIn);
  const [heightIn, setHeightIn] = useState(studio.trimHeightIn);
  const [headerTitle, setHeaderTitle] = useState('Daily Planner');
  const [accentColor, setAccentColor] = useState('#0f172a');
  const [pageCount, setPageCount] = useState(60);
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const safePageCount = Math.max(1, Math.min(300, Number.isFinite(pageCount) ? Math.round(pageCount) : 1));

  useEffect(() => {
    const c = renderPlannerCanvas({ widthIn, heightIn, type, headerTitle, accentColor });
    const t = previewRef.current;
    if (!t) return;
    t.width = c.width;
    t.height = c.height;
    t.getContext('2d')?.drawImage(c, 0, 0);
  }, [widthIn, heightIn, type, headerTitle, accentColor]);

  const exportPdf = async () => {
    setBusy(true);
    setProgress({ done: 0, total: safePageCount });
    try {
      const c = renderPlannerCanvas({ widthIn, heightIn, type, headerTitle, accentColor });
      const dataUrl = c.toDataURL('image/png');
      const pages: TrimPdfPageInput[] = Array.from({ length: safePageCount }, () => ({
        kind: 'image',
        imageDataUrl: dataUrl,
      }));
      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn,
        heightIn,
        marginIn: 0,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const fname = `kdp-${type}-${pages.length}p.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote(`Exported ${fname} and queued in Studio Preflight Checker.`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const sendToInteriorBuilder = () => {
    const c = renderPlannerCanvas({ widthIn, heightIn, type, headerTitle, accentColor });
    addStudioAsset({
      sourceTool: 'Planner & Journal Generator',
      title: `${headerTitle} (${widthIn}×${heightIn}")`,
      kind: 'low-content',
      dataUrl: c.toDataURL('image/png'),
    });
    setSentNote('Planner sheet added to Studio Queue for Interior PDF Builder.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="pl-type" className={kdpLabelClass}>Planner / Journal Template</label>
          <select
            id="pl-type"
            value={type}
            onChange={(e) => {
              const t = e.target.value as PlannerType;
              setType(t);
              setHeaderTitle(PLANNER_LABELS[t]);
            }}
            className={kdpInputClass}
          >
            {Object.entries(PLANNER_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pl-title" className={kdpLabelClass}>Header Banner Text</label>
          <input id="pl-title" type="text" value={headerTitle} onChange={(e) => setHeaderTitle(e.target.value)} className={kdpInputClass} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pl-trim" className={kdpLabelClass}>Trim Size</label>
          <select
            id="pl-trim"
            value={`${widthIn}x${heightIn}`}
            onChange={(e) => {
              const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="pl-accent" className={kdpLabelClass}>Accent Color</label>
            <input id="pl-accent" type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer" />
          </div>
          <div className="space-y-1">
            <label htmlFor="pl-pages" className={kdpLabelClass}>Multi-Page Copies (1–300)</label>
            <input id="pl-pages" type="number" min={1} max={300} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value) || 1)} className={`${kdpInputClass} font-mono`} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => downloadDataUrl(`${type}.png`, renderPlannerCanvas({ widthIn, heightIn, type, headerTitle, accentColor }).toDataURL('image/png'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {progress ? `Building ${progress.done}/${progress.total}...` : `Export ${safePageCount}-Page PDF`}
          </button>
          <button type="button" onClick={sendToInteriorBuilder} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Interior Builder
          </button>
        </div>

        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Combine Layouts in Interior Builder" to="/tool/kdp-interior-pdf-builder" />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={previewRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 18. COLORING PAGE CREATOR
// ============================================================================

type PresetLineArt = 'uploaded' | 'botanical-bloom' | 'celestial-sun-moon' | 'geometric-mosaic';

function drawProceduralLineArt(ctx: CanvasRenderingContext2D, w: number, h: number, scene: PresetLineArt, strokeWidth: number) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = strokeWidth * 2;
  ctx.lineJoin = 'round';
  const cx = w / 2;
  const cy = h / 2;
  const rMax = Math.min(w, h) * 0.4;

  // Frame border
  ctx.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);

  if (scene === 'botanical-bloom') {
    for (let ring = 3; ring >= 1; ring--) {
      const petals = 8 + ring * 4;
      const rad = (rMax / 3) * ring;
      for (let i = 0; i < petals; i++) {
        const a = (i * Math.PI * 2) / petals;
        const px = cx + Math.cos(a) * rad * 0.65;
        const py = cy + Math.sin(a) * rad * 0.65;
        ctx.beginPath();
        ctx.ellipse(px, py, rad * 0.34, rad * 0.16, a, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(cx, cy, rMax * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
  } else if (scene === 'celestial-sun-moon') {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      const r1 = rMax * 0.48;
      const r2 = i % 2 === 0 ? rMax * 0.92 : rMax * 0.72;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.14) * r1, cy + Math.sin(a - 0.14) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.lineTo(cx + Math.cos(a + 0.14) * r1, cy + Math.sin(a + 0.14) * r1);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, rMax * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + rMax * 0.08, cy, rMax * 0.28, 0.4, Math.PI * 2 - 0.4);
    ctx.stroke();
  } else {
    const cols = 7;
    const cell = (w * 0.8) / cols;
    const startX = w * 0.1;
    const startY = (h - cell * cols) / 2;
    for (let r = 0; r < cols; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * cell;
        const y = startY + r * cell;
        ctx.strokeRect(x, y, cell, cell);
        ctx.beginPath();
        if ((r + c) % 2 === 0) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + cell, y + cell);
          ctx.moveTo(x + cell, y);
          ctx.lineTo(x, y + cell);
        } else {
          ctx.arc(x + cell / 2, y + cell / 2, cell * 0.35, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
    }
  }
}

export function ColoringPageCreatorTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [scene, setScene] = useState<PresetLineArt>('botanical-bloom');
  const [widthIn, setWidthIn] = useState(8.5);
  const [heightIn, setHeightIn] = useState(11);
  const [threshold, setThreshold] = useState(38);
  const [lineThickness, setLineThickness] = useState(2);
  const [attested, setAttested] = useState(true);
  const [sentNote, setSentNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const uploadedImgRef = useRef<HTMLImageElement | null>(null);
  const [uploadTick, setUploadTick] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (!attested) {
      setError('Confirm copyright attestation before uploading source artwork.');
      e.target.value = '';
      return;
    }
    const f = e.target.files?.[0];
    if (!f) return;
    setError('');
    const reader = new FileReader();
    reader.onerror = () => setError('Could not read selected image file.');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => setError('Unsupported or corrupt image file.');
      img.onload = () => {
        uploadedImgRef.current = img;
        setScene('uploaded');
        setUploadTick((t) => t + 1);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(f);
    e.target.value = '';
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = Math.round(widthIn * 180);
    const h = Math.round(heightIn * 180);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (scene !== 'uploaded' || !uploadedImgRef.current) {
      drawProceduralLineArt(ctx, w, h, scene, lineThickness);
      return;
    }

    const img = uploadedImgRef.current;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    const pad = Math.round(w * 0.06);
    const scale = Math.min((w - pad * 2) / img.naturalWidth, (h - pad * 2) / img.naturalHeight);
    const dw = Math.round(img.naturalWidth * scale);
    const dh = Math.round(img.naturalHeight * scale);
    const dx = Math.round((w - dw) / 2);
    const dy = Math.round((h - dh) / 2);
    ctx.drawImage(img, dx, dy, dw, dh);

    const frame = ctx.getImageData(0, 0, w, h);
    const src = new Uint8ClampedArray(frame.data);
    const out = frame.data;
    const lum = (x: number, y: number) => {
      const idx = (y * w + x) * 4;
      return 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
    };

    // Pass 1: blank white
    for (let i = 0; i < out.length; i += 4) {
      out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; out[i + 3] = 255;
    }

    const radius = Math.max(0, Math.round(lineThickness - 1));
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const gx = lum(x + 1, y) - lum(x - 1, y);
        const gy = lum(x, y + 1) - lum(x, y - 1);
        const mag = Math.hypot(gx, gy);
        if (mag > threshold) {
          for (let ry = -radius; ry <= radius; ry++) {
            for (let rx = -radius; rx <= radius; rx++) {
              const nx = x + rx;
              const ny = y + ry;
              if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                const idx = (ny * w + nx) * 4;
                out[idx] = 0; out[idx + 1] = 0; out[idx + 2] = 0;
              }
            }
          }
        }
      }
    }
    ctx.putImageData(frame, 0, 0);
  }, [scene, widthIn, heightIn, threshold, lineThickness, uploadTick]);

  const exportPdf = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setBusy(true);
    try {
      const bytes = await buildTrimmedPdfFromPages([{ kind: 'image', imageDataUrl: c.toDataURL('image/png') }], {
        widthIn,
        heightIn,
        marginIn: 0,
      });
      downloadBlob(`coloring-page-${widthIn}x${heightIn}.pdf`, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    } finally {
      setBusy(false);
    }
  };

  const sendToColoringBuilder = () => {
    const c = canvasRef.current;
    if (!c) return;
    addStudioAsset({
      sourceTool: 'Coloring Page Creator',
      title: scene === 'uploaded' ? 'Custom Line Art Page' : `Line Art (${scene})`,
      kind: 'coloring',
      dataUrl: c.toDataURL('image/png'),
    });
    setSentNote('Coloring page added to Coloring Book Interior Builder queue.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="cp-scene" className={kdpLabelClass}>Line-Art Source</label>
          <select id="cp-scene" value={scene} onChange={(e) => setScene(e.target.value as PresetLineArt)} className={kdpInputClass}>
            <option value="botanical-bloom">Procedural Botanical Bloom</option>
            <option value="celestial-sun-moon">Procedural Celestial Sun &amp; Crescent</option>
            <option value="geometric-mosaic">Procedural Geometric Tile Mosaic</option>
            {uploadedImgRef.current && <option value="uploaded">Uploaded Photo / Line-Art Extraction</option>}
          </select>
        </div>

        <KdpCopyrightAttestation checked={attested} onChange={setAttested} />

        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
          <Upload className="w-4 h-4" /> Convert Uploaded Image to Line Art
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" />
        </label>

        {error && <KdpError message={error} />}

        <div className="space-y-1.5">
          <label htmlFor="cp-trim" className={kdpLabelClass}>Page Trim Dimensions</label>
          <select
            id="cp-trim"
            value={`${widthIn}x${heightIn}`}
            onChange={(e) => {
              const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="cp-thick" className={kdpLabelClass}>Line Thickness ({lineThickness}px)</label>
          <input id="cp-thick" type="range" min={1} max={4} step={0.5} value={lineThickness} onChange={(e) => setLineThickness(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
        </div>

        {scene === 'uploaded' && (
          <div className="space-y-1">
            <label htmlFor="cp-thresh" className={kdpLabelClass}>Edge Detection Sensitivity ({threshold})</label>
            <input id="cp-thresh" type="range" min={12} max={110} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => canvasRef.current && downloadDataUrl('coloring-page.png', canvasRef.current.toDataURL('image/png'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer">
            <Download className="w-4 h-4" /> PNG
          </button>
          <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium disabled:opacity-50 cursor-pointer">
            <Download className="w-4 h-4" /> {busy ? 'Exporting...' : 'Export PDF'}
          </button>
          <button type="button" onClick={sendToColoringBuilder} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Coloring Book Builder
          </button>
        </div>

        {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
        <KdpNextStepLink label="Build Full Coloring Book" to="/tool/kdp-coloring-book-interior-builder" onSaveBeforeNavigate={() => updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn })} />
      </div>

      <div className="lg:col-span-7 flex justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <canvas ref={canvasRef} className="max-w-full max-h-[540px] w-auto h-auto object-contain shadow-md bg-white border border-slate-300" />
      </div>
    </div>
  );
}

// ============================================================================
// 19. COLORING BOOK INTERIOR BUILDER
// ============================================================================

export function ColoringBookInteriorBuilderTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [widthIn, setWidthIn] = useState(8.5);
  const [heightIn, setHeightIn] = useState(11);
  const [marginIn, setMarginIn] = useState(0.5);
  const [includeTitlePage, setIncludeTitlePage] = useState(true);
  const [includeCopyrightPage, setIncludeCopyrightPage] = useState(true);
  const [insertBlankBacking, setInsertBlankBacking] = useState(true);
  const [attested, setAttested] = useState(true);
  const [bookTitle, setBookTitle] = useState(studio.bookTitle || 'Mindful Coloring Collection');
  const [authorName, setAuthorName] = useState(studio.author || 'Author Name');
  const [studioQueue, setStudioQueue] = useState<StudioAssetPage[]>(() => getStudioAssets('coloring'));
  const [illustrations, setIllustrations] = useState<Array<{ id: string; title: string; dataUrl: string }>>([]);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    return subscribeStudioProject(() => {
      setStudioQueue(getStudioAssets('coloring'));
    });
  }, []);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (!attested) {
      setError('Confirm copyright attestation before uploading custom illustrations.');
      e.target.value = '';
      return;
    }
    const files = Array.from(e.target.files || []);
    setError('');
    files.forEach((f) => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) {
        setError('Coloring Book Builder accepts PNG, JPEG, or WebP illustrations.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = String(reader.result);
        if (f.type === 'image/webp') {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            const ctx = c.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, c.width, c.height);
              ctx.drawImage(img, 0, 0);
              setIllustrations((prev) => [...prev, { id: `up-${Date.now()}-${Math.random()}`, title: f.name, dataUrl: c.toDataURL('image/png') }]);
            }
          };
          img.src = rawUrl;
        } else {
          setIllustrations((prev) => [...prev, { id: `up-${Date.now()}-${Math.random()}`, title: f.name, dataUrl: rawUrl }]);
        }
      };
      reader.readAsDataURL(f);
    });
    e.target.value = '';
  };

  const importAllFromStudio = () => {
    const fresh = getStudioAssets('coloring');
    setStudioQueue(fresh);
    if (fresh.length === 0) {
      setError('No coloring pages in Studio queue yet. Create pages in Mandala Creator or Coloring Page Creator and click "Send to Coloring Book Builder".');
      return;
    }
    setError('');
    setIllustrations((prev) => [
      ...prev,
      ...fresh.map((a) => ({ id: `imp-${a.id}-${Date.now()}`, title: a.title, dataUrl: a.dataUrl })),
    ]);
  };

  const totalBookPages =
    (includeTitlePage ? 1 : 0) +
    (includeCopyrightPage ? 1 : 0) +
    illustrations.length * (insertBlankBacking ? 2 : 1);

  const exportBookPdf = async () => {
    if (illustrations.length === 0) {
      setError('Add at least 1 illustration before exporting your coloring book PDF.');
      return;
    }
    setError('');
    setStatusMsg('');
    const pages: TrimPdfPageInput[] = [];
    if (includeTitlePage) {
      pages.push({ kind: 'text', title: bookTitle, body: `An Original Coloring Book\n\nIllustrated by ${authorName}` });
    }
    if (includeCopyrightPage) {
      pages.push({
        kind: 'text',
        title: 'Copyright & License',
        body: `Copyright © ${new Date().getFullYear()} ${authorName}.\nAll rights reserved.\nSingle-sided coloring layout prepared for print-on-demand.`,
      });
    }
    for (const ill of illustrations) {
      pages.push({ kind: 'image', imageDataUrl: ill.dataUrl });
      if (insertBlankBacking) {
        pages.push({ kind: 'text', title: '', body: ' ' });
      }
    }

    setProgress({ done: 0, total: pages.length });
    try {
      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn,
        heightIn,
        marginIn,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const fname = `kdp-coloring-book-${widthIn}x${heightIn}-${pages.length}p.pdf`;
      setStudioInteriorPdf(fname, bytes);
      updateStudioProject({ trimWidthIn: widthIn, trimHeightIn: heightIn, pageCount: pages.length, bookTitle, author: authorName });
      downloadBlob(fname, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setStatusMsg(`Exported ${fname} (${pages.length} pages) and queued in Studio Preflight Checker.`);
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="cb-title" className={kdpLabelClass}>Book Title</label>
          <input id="cb-title" type="text" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="cb-author" className={kdpLabelClass}>Author / Illustrator</label>
          <input id="cb-author" type="text" value={authorName} onChange={(e) => setAuthorName(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="cb-trim" className={kdpLabelClass}>Trim Size</label>
          <select
            id="cb-trim"
            value={`${widthIn}x${heightIn}`}
            onChange={(e) => {
              const f = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (f) { setWidthIn(f.widthIn); setHeightIn(f.heightIn); }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
          </select>
        </div>
      </div>

      <KdpCopyrightAttestation checked={attested} onChange={setAttested} />

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={importAllFromStudio} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-blue-500 cursor-pointer">
          <Layers className="w-4 h-4" /> Import Studio Coloring Pages ({studioQueue.length})
        </button>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
          <Upload className="w-4 h-4" /> Upload Illustrations (PNG/JPG/WebP)
          <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm cursor-pointer">
          <input type="checkbox" checked={includeTitlePage} onChange={(e) => setIncludeTitlePage(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Include Title Page
        </label>
        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm cursor-pointer">
          <input type="checkbox" checked={includeCopyrightPage} onChange={(e) => setIncludeCopyrightPage(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Include Copyright Page
        </label>
        <label className="flex items-center gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm cursor-pointer">
          <input type="checkbox" checked={insertBlankBacking} onChange={(e) => setInsertBlankBacking(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Blank Backing Pages
        </label>
        <div className="space-y-1">
          <label htmlFor="cb-margin" className="text-xs font-medium text-slate-600 dark:text-slate-400">Page Margin (in)</label>
          <input id="cb-margin" type="number" min={0.25} max={1.5} step={0.05} value={marginIn} onChange={(e) => setMarginIn(Number(e.target.value))} className={`${kdpInputClass} font-mono py-1.5`} />
        </div>
      </div>

      {error && <KdpError message={error} />}
      {totalBookPages > 0 && totalBookPages < 24 && (
        <KdpWarning>Total compiled book length is {totalBookPages} pages. Amazon KDP paperback minimum is 24 pages.</KdpWarning>
      )}

      {illustrations.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
          {illustrations.map((ill, idx) => (
            <div key={ill.id} className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2">
              <img src={ill.dataUrl} alt={ill.title} className="w-full h-28 object-contain bg-slate-50 rounded" />
              <div className="text-[11px] font-medium truncate">{idx + 1}. {ill.title}</div>
              <div className="flex items-center justify-between text-xs">
                <div className="flex gap-1">
                  <button type="button" disabled={idx === 0} onClick={() => setIllustrations((p) => { const c = [...p]; [c[idx], c[idx - 1]] = [c[idx - 1], c[idx]]; return c; })} className="p-1 rounded hover:bg-slate-100 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                  <button type="button" disabled={idx === illustrations.length - 1} onClick={() => setIllustrations((p) => { const c = [...p]; [c[idx], c[idx + 1]] = [c[idx + 1], c[idx]]; return c; })} className="p-1 rounded hover:bg-slate-100 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                  <button type="button" title="Duplicate" onClick={() => setIllustrations((p) => [...p, { ...ill, id: `dup-${Date.now()}-${Math.random()}` }])} className="p-1 rounded hover:bg-slate-100 cursor-pointer"><Plus className="w-3 h-3" /></button>
                </div>
                <button type="button" onClick={() => setIllustrations((p) => p.filter((_, i) => i !== idx))} className="p-1 text-rose-600 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {progress && (
        <div className="text-xs font-mono text-slate-600 dark:text-slate-300">Building Coloring Book PDF: {progress.done}/{progress.total} pages...</div>
      )}

      {statusMsg && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <button
        type="button"
        disabled={Boolean(progress)}
        onClick={exportBookPdf}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer"
      >
        <Download className="w-4 h-4" /> Export Coloring Book PDF ({totalBookPages} Pages)
      </button>

      <KdpComplianceNotice>
        <p>Inserting blank backing pages prevents ink bleed-through with markers and crayons on standard KDP paper stocks.</p>
      </KdpComplianceNotice>

      <KdpNextStepLink label="Validate Book in PDF Preflight Checker" to="/tool/kdp-pdf-preflight-checker" />
    </div>
  );
}
