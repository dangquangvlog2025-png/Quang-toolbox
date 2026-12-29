import { useState, useEffect } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  Printer,
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
  Search,
  Loader2,
  CopyPlus,
  Plus,
} from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { extractPdfPageText, formatBytes, loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';
import { downloadBlob } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

/* =========================== PDF24 CREATOR (WEB) =========================== */
interface CreatorPage {
  id: string;
  sourceFileId: string;
  kind: 'pdf' | 'image';
  pageIndex: number; // 0-based for pdf
  label: string;
  thumb: string;
  rotation: number;
}

export function Pdf24CreatorTool() {
  const [sourceBuffers, setSourceBuffers] = useState<Record<string, { bytes: ArrayBuffer; mime: string }>>({});
  const [pages, setPages] = useState<CreatorPage[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const addFiles = async (files: File[]) => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const nextSources: Record<string, { bytes: ArrayBuffer; mime: string }> = {};
      const nextPages: CreatorPage[] = [];

      for (const file of files) {
        const fid = `${file.name}-${Date.now()}-${Math.random()}`;
        const bytes = await file.arrayBuffer();
        nextSources[fid] = { bytes, mime: file.type };

        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
          const doc = await loadPdfDocument(bytes.slice(0));
          for (let i = 1; i <= doc.numPages; i++) {
            const canvas = await renderPdfPageToCanvas(doc, i, 0.35);
            nextPages.push({
              id: `${fid}-p${i}`,
              sourceFileId: fid,
              kind: 'pdf',
              pageIndex: i - 1,
              label: `${file.name} • p.${i}`,
              thumb: canvas.toDataURL('image/jpeg', 0.72),
              rotation: 0,
            });
          }
          await doc.cleanup();
        } else if (file.type.startsWith('image/')) {
          const url = URL.createObjectURL(new Blob([bytes], { type: file.type }));
          nextPages.push({
            id: `${fid}-img`,
            sourceFileId: fid,
            kind: 'image',
            pageIndex: 0,
            label: file.name,
            thumb: url,
            rotation: 0,
          });
        }
      }
      setSourceBuffers((prev) => ({ ...prev, ...nextSources }));
      setPages((prev) => [...prev, ...nextPages]);
      setStatus(`Added ${nextPages.length} page(s) to queue.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load files into creator workspace.');
    } finally {
      setBusy(false);
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const dropPage = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      return;
    }
    setPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(dragIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
    setDragIdx(null);
  };

  const duplicate = (idx: number) => {
    setPages((prev) => {
      const p = prev[idx];
      const clone: CreatorPage = { ...p, id: `${p.id}-dup-${Date.now()}-${Math.random()}` };
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      return copy;
    });
  };

  const rotate = (id: string) =>
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p)));

  const remove = (id: string) => setPages((prev) => prev.filter((p) => p.id !== id));

  const clearQueue = () => {
    pages.forEach((p) => {
      if (p.kind === 'image' && p.thumb.startsWith('blob:')) URL.revokeObjectURL(p.thumb);
    });
    setPages([]);
    setSourceBuffers({});
    setStatus('');
    setError('');
  };

  const exportPdf = async () => {
    if (pages.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const out = await PDFDocument.create();
      const loadedDocs: Record<string, PDFDocument> = {};

      for (const p of pages) {
        const src = sourceBuffers[p.sourceFileId];
        if (!src) continue;
        if (p.kind === 'pdf') {
          if (!loadedDocs[p.sourceFileId]) {
            loadedDocs[p.sourceFileId] = await PDFDocument.load(src.bytes.slice(0));
          }
          const [copied] = await out.copyPages(loadedDocs[p.sourceFileId], [p.pageIndex]);
          if (p.rotation) {
            copied.setRotation(degrees((copied.getRotation().angle + p.rotation) % 360));
          }
          out.addPage(copied);
        } else {
          const isPng = src.mime.includes('png');
          const img = isPng ? await out.embedPng(src.bytes) : await out.embedJpg(src.bytes);
          const page = out.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
          if (p.rotation) page.setRotation(degrees(p.rotation));
        }
      }
      const bytes = await out.save();
      downloadBlob('creator_output.pdf', new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setStatus(`Saved creator_output.pdf (${pages.length} pages, ${formatBytes(bytes.byteLength)}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build merged PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
        <div className="font-semibold text-slate-800 dark:text-slate-100">Web PDF Creator Workspace</div>
        <p>Combine PDFs and JPG/PNG images, drag thumbnails to reorder, duplicate, rotate, or delete individual pages before exporting a single clean PDF — zero installation required.</p>
      </div>
      <FileDropzone
        accept=".pdf,application/pdf,.jpg,.jpeg,.png,image/jpeg,image/png"
        multiple
        label="Add PDFs or JPG/PNG images to your workspace"
        onFiles={addFiles}
        disabled={busy}
      />
      {busy && (
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Working...
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {status && !busy && <p className="text-xs text-emerald-700 dark:text-emerald-400">{status}</p>}
      {pages.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums">
              {pages.length} page(s) in queue · Drag cards to reorder
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={clearQueue}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Clear queue
              </button>
              <button
                type="button"
                onClick={exportPdf}
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Save Combined PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dropPage(idx)}
                className={`p-2 rounded-xl border bg-white dark:bg-slate-900 space-y-2 cursor-grab active:cursor-grabbing ${
                  dragIdx === idx ? 'border-blue-500 opacity-70' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="aspect-[3/4] bg-slate-100 dark:bg-slate-950 rounded-lg overflow-hidden flex items-center justify-center relative">
                  <img
                    src={p.thumb}
                    alt={p.label}
                    style={{ transform: `rotate(${p.rotation}deg)` }}
                    className="max-h-full max-w-full object-contain transition-transform"
                  />
                  <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-[9px] text-white tabular-nums">{idx + 1}</span>
                </div>
                <div className="text-[11px] truncate text-slate-600 dark:text-slate-300">{p.label}</div>
                <div className="flex items-center justify-between gap-0.5">
                  <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} title="Move left" className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer">
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => move(idx, 1)} disabled={idx === pages.length - 1} title="Move right" className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer">
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => duplicate(idx)} title="Duplicate page" className="p-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <CopyPlus className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => rotate(p.id)} title="Rotate 90°" className="p-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer">
                    <RotateCw className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => remove(p.id)} title="Delete page" className="p-1 rounded border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================== VIRTUAL PDF PRINTER =========================== */
interface PrintJob {
  id: string;
  title: string;
  headerText: string;
  footerText: string;
  content: string;
  paper: 'a4' | 'letter' | 'legal';
  orientation: 'portrait' | 'landscape';
  marginMm: number;
  fontSize: number;
}

function renderJobToPdf(job: PrintJob): jsPDF {
  const dims: Record<'a4' | 'letter' | 'legal', [number, number]> = {
    a4: [210, 297],
    letter: [215.9, 279.4],
    legal: [215.9, 355.6],
  };
  const [rawW, rawH] = dims[job.paper];
  const pageW = job.orientation === 'portrait' ? rawW : rawH;
  const pageH = job.orientation === 'portrait' ? rawH : rawW;

  const pxPerMm = 6;
  const cw = Math.round(pageW * pxPerMm);
  const ch = Math.round(pageH * pxPerMm);
  const m = Math.round(job.marginMm * pxPerMm);

  const pdf = new jsPDF({ orientation: job.orientation, unit: 'mm', format: job.paper });
  const lines = job.content.split(/\r?\n/);

  const makeCanvas = () => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);
    return { c, ctx };
  };

  const drawChrome = (ctx: CanvasRenderingContext2D, pageNum: number) => {
    ctx.fillStyle = '#64748b';
    ctx.font = `500 ${Math.round(9 * 2.2)}px Inter, system-ui, sans-serif`;
    if (job.headerText) ctx.fillText(job.headerText, m, Math.round(m * 0.6));
    if (job.footerText) ctx.fillText(job.footerText, m, ch - Math.round(m * 0.45));
    ctx.fillText(`Page ${pageNum}`, cw - m - 90, ch - Math.round(m * 0.45));
  };

  let pageNum = 1;
  let { c, ctx } = makeCanvas();
  drawChrome(ctx, pageNum);
  let y = m + 30;

  if (job.title.trim()) {
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 ${Math.round((job.fontSize + 8) * 2.2)}px Inter, system-ui, sans-serif`;
    ctx.fillText(job.title, m, y);
    y += Math.round((job.fontSize + 14) * 2.6);
  }

  const bodyPx = Math.round(job.fontSize * 2.2);
  const lineHeight = Math.round(bodyPx * 1.5);
  const maxLineW = cw - m * 2;
  ctx.fillStyle = '#1e293b';
  ctx.font = `400 ${bodyPx}px Inter, system-ui, sans-serif`;

  const flushPage = () => {
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pageW, pageH);
  };

  for (const para of lines) {
    if (!para.trim()) {
      y += Math.round(lineHeight * 0.6);
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxLineW && current) {
        if (y + lineHeight > ch - m) {
          flushPage();
          pdf.addPage();
          pageNum += 1;
          const next = makeCanvas();
          c = next.c;
          ctx = next.ctx;
          drawChrome(ctx, pageNum);
          ctx.fillStyle = '#1e293b';
          ctx.font = `400 ${bodyPx}px Inter, system-ui, sans-serif`;
          y = m + 20;
        }
        ctx.fillText(current, m, y);
        y += lineHeight;
        current = word;
      } else {
        current = test;
      }
    }
    if (current) {
      if (y + lineHeight > ch - m) {
        flushPage();
        pdf.addPage();
        pageNum += 1;
        const next = makeCanvas();
        c = next.c;
        ctx = next.ctx;
        drawChrome(ctx, pageNum);
        ctx.fillStyle = '#1e293b';
        ctx.font = `400 ${bodyPx}px Inter, system-ui, sans-serif`;
        y = m + 20;
      }
      ctx.fillText(current, m, y);
      y += lineHeight;
    }
  }

  flushPage();
  return pdf;
}

export function PdfPrinterTool() {
  const [title, setTitle] = useState('Document Title');
  const [headerText, setHeaderText] = useState('Printed via QUANG TOOLBOX Virtual PDF Printer');
  const [footerText, setFooterText] = useState('Confidential • Client-Side Export');
  const [content, setContent] = useState('Paste or type any text here, select paper size and orientation, then click Save as PDF or add jobs to your virtual print queue.\n\nSupports full Unicode including Vietnamese diacritics (Tiếng Việt có dấu).');
  const [paper, setPaper] = useState<'a4' | 'letter' | 'legal'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [marginMm, setMarginMm] = useState(18);
  const [fontSize, setFontSize] = useState(14);
  const [queue, setQueue] = useState<PrintJob[]>([]);

  const currentJob = (): PrintJob => ({
    id: `${Date.now()}-${Math.random()}`,
    title,
    headerText,
    footerText,
    content,
    paper,
    orientation,
    marginMm,
    fontSize,
  });

  const exportPdf = (job = currentJob()) => {
    const pdf = renderJobToPdf(job);
    pdf.save(`${sanitizeOutputFilename(job.title.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'printed_document')}.pdf`);
  };

  const addToQueue = () => {
    setQueue((prev) => [...prev, currentJob()]);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Paper Size</span>
              <select value={paper} onChange={(e) => setPaper(e.target.value as 'a4' | 'letter' | 'legal')} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">Letter (8.5 × 11 in)</option>
                <option value="legal">Legal (8.5 × 14 in)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Orientation</span>
              <select value={orientation} onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">Margins: {marginMm} mm</span>
              <input type="range" min={8} max={35} value={marginMm} onChange={(e) => setMarginMm(Number(e.target.value))} className="w-full mt-2" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">Font: {fontSize} pt</span>
              <input type="range" min={10} max={24} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full mt-2" />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Document title" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={headerText} onChange={(e) => setHeaderText(e.target.value)} placeholder="Header text" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
            <input value={footerText} onChange={(e) => setFooterText(e.target.value)} placeholder="Footer text" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
          </div>

          <textarea
            rows={8}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-800 dark:text-slate-100"
          />

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportPdf()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">
              <Download className="w-4 h-4" /> Save as PDF
            </button>
            <button type="button" onClick={addToQueue} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Add to Print Queue
            </button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <Printer className="w-4 h-4" /> System Print Dialog
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-3">
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-500 mb-2 uppercase tracking-wider">Live Layout Preview ({paper.toUpperCase()} {orientation})</div>
            <div
              className="mx-auto bg-white text-slate-900 rounded shadow border border-slate-200 flex flex-col justify-between overflow-hidden"
              style={{
                aspectRatio: orientation === 'portrait' ? '210 / 297' : '297 / 210',
                maxHeight: '260px',
                padding: `${Math.max(8, Math.round(marginMm * 0.65))}px`,
              }}
            >
              <div className="text-[8px] text-slate-400 truncate">{headerText}</div>
              <div className="flex-1 py-2 overflow-hidden space-y-1">
                <div className="font-bold truncate" style={{ fontSize: `${Math.max(9, fontSize * 0.72)}px` }}>{title}</div>
                <div className="text-[8px] leading-snug text-slate-600 line-clamp-6 whitespace-pre-wrap">{content}</div>
              </div>
              <div className="flex justify-between text-[7px] text-slate-400">
                <span className="truncate">{footerText}</span>
                <span className="shrink-0 ml-1">Page 1</span>
              </div>
            </div>
          </div>

          {queue.length > 0 && (
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-200">Print Queue ({queue.length})</div>
              <div className="space-y-1.5 max-h-40 overflow-auto">
                {queue.map((job) => (
                  <div key={job.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-950">
                    <span className="truncate">{job.title || 'Untitled'} ({job.paper.toUpperCase()})</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => exportPdf(job)} className="text-blue-600 font-semibold hover:underline cursor-pointer">PDF</button>
                      <button type="button" onClick={() => setQueue((q) => q.filter((item) => item.id !== job.id))} className="text-rose-500 p-0.5 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================== PDF READER =========================== */
export function PdfReaderTool() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [texts, setTexts] = useState<string[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [mode, setMode] = useState<'normal' | 'night' | 'sepia'>('normal');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openFile = async (f: File, pw?: string) => {
    setBusy(true);
    setError('');
    try {
      const doc = await loadPdfDocument(await f.arrayBuffer(), pw || undefined);
      const imgs: string[] = [];
      const txts: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        imgs.push((await renderPdfPageToCanvas(doc, i, 1.4)).toDataURL('image/png'));
        txts.push(await extractPdfPageText(doc, i));
      }
      await doc.cleanup();
      setSourceFile(f);
      setNeedsPassword(false);
      setPages(imgs);
      setTexts(txts);
      setPageIdx(0);
    } catch (err) {
      const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: string }).name) : '';
      if (name === 'PasswordException') {
        setSourceFile(f);
        setNeedsPassword(true);
        setError(pw ? 'Incorrect password. Please try again.' : 'This PDF is password-protected. Enter the password below to open.');
      } else {
        setError(err instanceof Error ? `Failed to open PDF: ${err.message}` : 'Could not open PDF file.');
      }
    } finally {
      setBusy(false);
    }
  };

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setPassword('');
    await openFile(f);
  };

  useEffect(() => {
    if (pages.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') setPageIdx((p) => Math.min(pages.length - 1, p + 1));
      if (e.key === 'ArrowLeft') setPageIdx((p) => Math.max(0, p - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pages.length]);

  const matchingPages = query.trim()
    ? texts
        .map((t, i) => (t.toLowerCase().includes(query.toLowerCase()) ? i : -1))
        .filter((i) => i >= 0)
    : [];

  const filterStyle =
    mode === 'night'
      ? 'invert(0.92) hue-rotate(180deg)'
      : mode === 'sepia'
        ? 'sepia(0.45) contrast(0.95)'
        : 'none';

  const copyPageText = async () => {
    await navigator.clipboard.writeText(texts[pageIdx] || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (pages.length === 0) {
    return (
      <div className="space-y-3">
        <FileDropzone accept=".pdf,application/pdf" label="Open a PDF in the full interactive reader" hint="Thumbnails, zoom, normal/sepia/night modes, search, password support, and keyboard arrows." onFiles={load} disabled={busy} />
        {needsPassword && sourceFile && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter PDF password" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs flex-1 min-w-[180px]" />
            <button type="button" onClick={() => void openFile(sourceFile, password)} disabled={busy || !password} className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">Unlock &amp; Open</button>
          </div>
        )}
        {busy && <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Rendering pages...</div>}
        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={pageIdx <= 0} onClick={() => setPageIdx((p) => p - 1)} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30 cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
          <span className="tabular-nums font-medium px-2">{pageIdx + 1} / {pages.length}</span>
          <button type="button" disabled={pageIdx >= pages.length - 1} onClick={() => setPageIdx((p) => p + 1)} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30 cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
        </div>

        <div className="flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find in PDF..."
            className="w-36 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          {query && (
            <span className="text-[11px] text-slate-500 tabular-nums">
              {matchingPages.length} page(s)
              {matchingPages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = matchingPages.find((i) => i > pageIdx) ?? matchingPages[0];
                    setPageIdx(next);
                  }}
                  className="ml-1 text-blue-600 underline cursor-pointer"
                >
                  Next
                </button>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setZoom((z) => Math.max(50, z - 15))} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"><ZoomOut className="w-3.5 h-3.5" /></button>
          <span className="tabular-nums w-10 text-center">{zoom}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(200, z + 15))} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"><ZoomIn className="w-3.5 h-3.5" /></button>
          <select value={mode} onChange={(e) => setMode(e.target.value as 'normal' | 'night' | 'sepia')} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="normal">Normal</option>
            <option value="sepia">Sepia</option>
            <option value="night">Night</option>
          </select>
          <button type="button" onClick={copyPageText} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            Text
          </button>
          {sourceFile && (
            <button type="button" onClick={() => downloadBlob(sourceFile.name, sourceFile)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
          <button type="button" onClick={() => { setPages([]); setSourceFile(null); setTexts([]); }} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">Close</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[120px_1fr] gap-3">
        <div className="flex lg:flex-col gap-2 overflow-auto max-h-[600px] p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          {pages.map((src, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPageIdx(i)}
              className={`shrink-0 rounded-lg overflow-hidden border-2 cursor-pointer ${
                i === pageIdx ? 'border-blue-600' : 'border-transparent hover:border-slate-300'
              }`}
            >
              <img src={src} alt={`Thumb ${i + 1}`} className="w-20 lg:w-full bg-white" />
            </button>
          ))}
        </div>
        <div className="overflow-auto p-4 rounded-xl bg-slate-200/70 dark:bg-slate-950 flex justify-center items-start max-h-[600px]">
          <img
            src={pages[pageIdx]}
            alt={`Page ${pageIdx + 1}`}
            style={{ width: `${zoom}%`, filter: filterStyle }}
            className="max-w-none shadow-md rounded bg-white"
          />
        </div>
      </div>
    </div>
  );
}
