import { useState } from 'react';
import { PDFDocument, PageSizes, StandardFonts, degrees, rgb } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  Download,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  RotateCw,
  Trash2,
  Copy,
  Check,
  Plus,
  Loader2,
  CheckCircle2,
  Printer,
} from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { loadPdfDocument, renderPdfPageToCanvas, extractPdfPageText, formatBytes } from '../../utils/pdfjs';
import { downloadBlob, downloadTextFile } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

function parseRangeIndices(spec: string, total: number): number[] {
  const out = new Set<number>();
  for (const part of spec.split(',')) {
    const seg = part.trim();
    if (!seg) continue;
    const range = seg.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const a = Math.max(1, parseInt(range[1], 10));
      const b = Math.min(total, parseInt(range[2], 10));
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i - 1);
    } else if (/^\d+$/.test(seg)) {
      const n = parseInt(seg, 10);
      if (n >= 1 && n <= total) out.add(n - 1);
    }
  }
  return Array.from(out).sort((a, b) => a - b);
}

interface PageThumb {
  id: string;
  fileIdx: number;
  pageIdx: number;
  label: string;
  thumb: string;
  rotation: number;
  selected: boolean;
}

function PageGridOrganizer({ mode }: { mode: 'assemble' | 'rearrange' | 'remove' | 'extract' | 'rotate' }) {
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState<PageThumb[]>([]);
  const [rangeInput, setRangeInput] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const loadFiles = async (incoming: File[]) => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const startIdx = files.length;
      const newThumbs: PageThumb[] = [];
      for (let fi = 0; fi < incoming.length; fi++) {
        const f = incoming[fi];
        const doc = await loadPdfDocument(await f.arrayBuffer());
        for (let p = 1; p <= doc.numPages; p++) {
          const c = await renderPdfPageToCanvas(doc, p, 0.45);
          newThumbs.push({
            id: `${Date.now()}-${fi}-${p}-${Math.random().toString(36).slice(2, 5)}`,
            fileIdx: startIdx + fi,
            pageIdx: p - 1,
            label: incoming.length > 1 || mode === 'assemble' ? `${f.name.slice(0, 12)} p.${p}` : `Page ${p}`,
            thumb: c.toDataURL('image/jpeg', 0.8),
            rotation: 0,
            selected: mode === 'extract',
          });
        }
        await doc.cleanup();
      }
      setFiles((prev) => [...prev, ...incoming]);
      setPages((prev) => [...prev, ...newThumbs]);
    } catch (err) {
      setError(err instanceof Error ? `Could not load PDF: ${err.message}` : 'Failed to load PDF file(s).');
    } finally {
      setBusy(false);
    }
  };

  const move = (idx: number, dir: -1 | 1) => {
    const t = idx + dir;
    if (t < 0 || t >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      [next[idx], next[t]] = [next[t], next[idx]];
      return next;
    });
  };

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      return;
    }
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setDragIdx(null);
  };

  const applyRange = () => {
    if (!rangeInput.trim()) return;
    const indices = new Set(parseRangeIndices(rangeInput, pages.length));
    if (indices.size === 0) {
      setError(`No valid pages matched "${rangeInput}" (valid range: 1-${pages.length}).`);
      return;
    }
    setError('');
    setPages((prev) => prev.map((p, idx) => ({ ...p, selected: indices.has(idx) })));
  };

  const rotateAll = (deg: number) => {
    setPages((prev) => prev.map((p) => ({ ...p, rotation: (p.rotation + deg) % 360 })));
  };

  const buildPdf = async () => {
    if (!pages.length) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const loaded = await Promise.all(files.map(async (f) => PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true })));
      const out = await PDFDocument.create();
      const target =
        mode === 'extract'
          ? pages.filter((p) => p.selected)
          : mode === 'remove'
          ? pages.filter((p) => !p.selected)
          : pages;
      if (target.length === 0) {
        setError('At least one page must remain in the output PDF.');
        return;
      }

      for (const item of target) {
        const srcDoc = loaded[item.fileIdx];
        const [cp] = await out.copyPages(srcDoc, [item.pageIdx]);
        if (item.rotation) {
          cp.setRotation(degrees((cp.getRotation().angle + item.rotation) % 360));
        }
        out.addPage(cp);
      }
      const bytes = await out.save();
      downloadBlob(`${mode}-result.pdf`, new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setStatus(`Exported ${target.length} page(s) (${formatBytes(bytes.byteLength)}).`);
    } catch (err) {
      setError(err instanceof Error ? `Export failed: ${err.message}` : 'Failed to build output PDF.');
    } finally {
      setBusy(false);
    }
  };

  const selectedCount = pages.filter((p) => p.selected).length;

  return (
    <div className="space-y-4">
      <FileDropzone
        accept=".pdf,application/pdf"
        multiple={mode === 'assemble'}
        label={mode === 'assemble' ? 'Add one or more PDFs to assemble' : 'Upload PDF to organize pages'}
        hint="Drag page cards to reorder or use quick controls below"
        onFiles={loadFiles}
        disabled={busy}
      />
      {busy && <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Processing pages...</div>}
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {pages.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {(mode === 'extract' || mode === 'remove') && (
                <>
                  <input
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    placeholder="e.g. 1-3, 5"
                    className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button type="button" onClick={applyRange} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer">Apply Range</button>
                  <button type="button" onClick={() => setPages((p) => p.map((x) => ({ ...x, selected: true })))} className="px-2 py-1.5 text-blue-700 dark:text-blue-400 cursor-pointer">All</button>
                  <button type="button" onClick={() => setPages((p) => p.map((x) => ({ ...x, selected: false })))} className="px-2 py-1.5 text-slate-600 dark:text-slate-400 cursor-pointer">None</button>
                </>
              )}
              {mode === 'rotate' && (
                <>
                  <button type="button" onClick={() => rotateAll(90)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer">Rotate All 90°</button>
                  <button type="button" onClick={() => rotateAll(180)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer">180°</button>
                  <button type="button" onClick={() => rotateAll(270)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer">270°</button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => { setFiles([]); setPages([]); setRangeInput(''); setStatus(''); setError(''); }}
              className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                draggable={mode === 'assemble' || mode === 'rearrange'}
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => (mode === 'assemble' || mode === 'rearrange') && e.preventDefault()}
                onDrop={() => handleDrop(idx)}
                onClick={() => (mode === 'remove' || mode === 'extract') && setPages((prev) => prev.map((x, i) => (i === idx ? { ...x, selected: !x.selected } : x)))}
                className={`p-2 rounded-xl border-2 bg-white dark:bg-slate-900 space-y-2 transition-all ${(mode === 'remove' || mode === 'extract') ? 'cursor-pointer' : mode === 'assemble' || mode === 'rearrange' ? 'cursor-grab active:cursor-grabbing' : ''} ${dragIdx === idx ? 'opacity-40 border-blue-500' : p.selected && mode === 'remove' ? 'border-rose-500 opacity-55' : p.selected && mode === 'extract' ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-800'}`}
              >
                <div className="aspect-[3/4] flex items-center justify-center bg-slate-100 dark:bg-slate-950 rounded overflow-hidden">
                  <img src={p.thumb} alt={p.label} style={{ transform: `rotate(${p.rotation}deg)` }} className="max-w-full max-h-full transition-transform pointer-events-none" />
                </div>
                <div className="text-[11px] font-medium text-center truncate">{p.label}</div>
                <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                  {(mode === 'assemble' || mode === 'rearrange') && (
                    <>
                      <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} title="Move left" className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"><ArrowLeft className="w-3 h-3" /></button>
                      <button type="button" onClick={() => move(idx, 1)} disabled={idx === pages.length - 1} title="Move right" className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"><ArrowRight className="w-3 h-3" /></button>
                    </>
                  )}
                  <button type="button" onClick={() => setPages((prev) => prev.map((x, i) => (i === idx ? { ...x, rotation: (x.rotation + 90) % 360 } : x)))} title="Rotate 90°" className="p-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"><RotateCw className="w-3 h-3" /></button>
                  {mode === 'assemble' && <button type="button" onClick={() => setPages((prev) => prev.filter((_, i) => i !== idx))} title="Remove" className="p-1 rounded border border-rose-200 text-rose-600 cursor-pointer"><Trash2 className="w-3 h-3" /></button>}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2">
            <span className="text-xs text-slate-500 tabular-nums">
              {mode === 'remove'
                ? `${selectedCount} marked for removal (${pages.length - selectedCount} will remain)`
                : mode === 'extract'
                ? `${selectedCount} of ${pages.length} selected for extraction`
                : `${pages.length} page(s) ready`}
              {status && <span className="ml-2 text-emerald-700 dark:text-emerald-400 font-medium">• {status}</span>}
            </span>
            <button type="button" disabled={busy} onClick={buildPdf} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
              <Download className="w-4 h-4" /> Export PDF
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export const AssemblePdfTool = () => <PageGridOrganizer mode="assemble" />;
export const RearrangePagesTool = () => <PageGridOrganizer mode="rearrange" />;
export const RemovePagesTool = () => <PageGridOrganizer mode="remove" />;
export const ExtractPagesTool = () => <PageGridOrganizer mode="extract" />;
export const RotatePagesTool = () => <PageGridOrganizer mode="rotate" />;

type WorkflowStepType = 'rotate' | 'watermark' | 'numbers' | 'grayscale' | 'stripMeta';

interface WorkflowStep {
  id: string;
  type: WorkflowStepType;
  enabled: boolean;
  value: string;
}

const STEP_LABELS: Record<WorkflowStepType, string> = {
  rotate: 'Rotate Pages',
  watermark: 'Add Watermark',
  numbers: 'Add Page Numbers',
  grayscale: 'Convert to Grayscale',
  stripMeta: 'Strip Metadata',
};

export function PdfWorkflowTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [steps, setSteps] = useState<WorkflowStep[]>([
    { id: 's1', type: 'rotate', enabled: false, value: '90' },
    { id: 's2', type: 'watermark', enabled: true, value: 'DRAFT' },
    { id: 's3', type: 'numbers', enabled: true, value: '{n} / {total}' },
    { id: 's4', type: 'stripMeta', enabled: false, value: '' },
  ]);
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState('');

  const moveStep = (idx: number, dir: -1 | 1) => {
    const t = idx + dir;
    if (t < 0 || t >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      [next[idx], next[t]] = [next[t], next[idx]];
      return next;
    });
  };

  const addStep = (type: WorkflowStepType) => {
    const defaultVal = type === 'rotate' ? '90' : type === 'watermark' ? 'CONFIDENTIAL' : type === 'numbers' ? '{n} / {total}' : '';
    setSteps((p) => [...p, { id: `s-${Date.now()}-${Math.random()}`, type, enabled: true, value: defaultVal }]);
  };

  const run = async () => {
    if (!files.length) return;
    setBusy(true);
    setError('');
    const trace: string[] = [];
    try {
      let currentBytes: Uint8Array;
      {
        trace.push(`Merging ${files.length} input PDF(s)...`);
        setLogs([...trace]);
        const merged = await PDFDocument.create();
        for (const f of files) {
          const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        currentBytes = await merged.save();
      }

      const activeSteps = steps.filter((s) => s.enabled);
      for (let i = 0; i < activeSteps.length; i++) {
        const st = activeSteps[i];
        trace.push(`Step ${i + 1}/${activeSteps.length}: ${STEP_LABELS[st.type]}...`);
        setLogs([...trace]);

        if (st.type === 'grayscale') {
          const src = await loadPdfDocument(currentBytes.slice().buffer as ArrayBuffer);
          let outPdf: jsPDF | null = null;
          for (let p = 1; p <= src.numPages; p++) {
            const c = await renderPdfPageToCanvas(src, p, 1.4);
            const ctx = c.getContext('2d')!;
            const img = ctx.getImageData(0, 0, c.width, c.height);
            const d = img.data;
            for (let k = 0; k < d.length; k += 4) {
              const lum = Math.round(0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]);
              d[k] = d[k + 1] = d[k + 2] = lum;
            }
            ctx.putImageData(img, 0, 0);
            const w = (c.width * 25.4) / 100;
            const h = (c.height * 25.4) / 100;
            if (!outPdf) outPdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'mm', format: [w, h] });
            else outPdf.addPage([w, h], w > h ? 'landscape' : 'portrait');
            outPdf.addImage(c.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, w, h);
            c.width = 0; c.height = 0;
          }
          await src.cleanup();
          if (outPdf) currentBytes = new Uint8Array(outPdf.output('arraybuffer'));
          continue;
        }

        const doc = await PDFDocument.load(currentBytes);
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const pages = doc.getPages();

        if (st.type === 'rotate') {
          const deg = parseInt(st.value, 10) || 90;
          pages.forEach((pg) => pg.setRotation(degrees((pg.getRotation().angle + deg) % 360)));
        } else if (st.type === 'watermark' && st.value.trim()) {
          const safe = st.value.replace(/[^\x20-\x7E]/g, '?');
          pages.forEach((pg) => {
            const { width, height } = pg.getSize();
            pg.drawText(safe, { x: width * 0.2, y: height * 0.5, size: 36, font, opacity: 0.22, rotate: degrees(35), color: rgb(0.3, 0.3, 0.3) });
          });
        } else if (st.type === 'numbers') {
          pages.forEach((pg, idx) => {
            const { width } = pg.getSize();
            const label = (st.value || '{n} / {total}').replace(/\{n\}/g, String(idx + 1)).replace(/\{total\}/g, String(pages.length));
            pg.drawText(label.replace(/[^\x20-\x7E]/g, '?'), { x: width / 2 - 18, y: 16, size: 10, font, color: rgb(0.3, 0.35, 0.42) });
          });
        } else if (st.type === 'stripMeta') {
          doc.setTitle(''); doc.setAuthor(''); doc.setSubject(''); doc.setKeywords([]); doc.setCreator(''); doc.setProducer('');
        }
        currentBytes = await doc.save();
      }

      downloadBlob('workflow-output.pdf', new Blob([currentBytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      trace.push(`Done! Downloaded workflow-output.pdf (${formatBytes(currentBytes.byteLength)}).`);
      setLogs([...trace]);
    } catch (err) {
      setError(err instanceof Error ? `Workflow failed: ${err.message}` : 'Workflow execution error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" multiple label="1. Add PDFs to queue for pipeline processing" onFiles={(fs) => { setFiles((p) => [...p, ...fs]); setError(''); }} />
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {files.map((f, i) => (
            <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {f.name}
              <button type="button" onClick={() => setFiles((p) => p.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-rose-600 cursor-pointer">×</button>
            </span>
          ))}
        </div>
      )}

      <div className="space-y-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
          <span className="font-semibold uppercase tracking-wide text-slate-500">Sequential Pipeline Steps</span>
          <div className="flex flex-wrap gap-1.5">
            {(['rotate', 'grayscale', 'watermark', 'numbers', 'stripMeta'] as WorkflowStepType[]).map((t) => (
              <button key={t} type="button" onClick={() => addStep(t)} className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] cursor-pointer">
                <Plus className="w-3 h-3" /> {STEP_LABELS[t]}
              </button>
            ))}
          </div>
        </div>
        {steps.map((st, idx) => (
          <div key={st.id} className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
            <input type="checkbox" checked={st.enabled} onChange={(e) => setSteps((p) => p.map((x) => (x.id === st.id ? { ...x, enabled: e.target.checked } : x)))} />
            <span className="font-semibold w-36">{idx + 1}. {STEP_LABELS[st.type]}</span>
            {st.type === 'rotate' && (
              <select value={st.value} onChange={(e) => setSteps((p) => p.map((x) => (x.id === st.id ? { ...x, value: e.target.value } : x)))} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                <option value="90">90° CW</option><option value="180">180°</option><option value="270">270° CCW</option>
              </select>
            )}
            {(st.type === 'watermark' || st.type === 'numbers') && (
              <input value={st.value} onChange={(e) => setSteps((p) => p.map((x) => (x.id === st.id ? { ...x, value: e.target.value } : x)))} placeholder={st.type === 'watermark' ? 'Watermark text' : '{n} / {total}'} className="flex-1 min-w-[140px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
            )}
            <div className="ml-auto flex items-center gap-1">
              <button type="button" onClick={() => moveStep(idx, -1)} disabled={idx === 0} className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
              <button type="button" onClick={() => moveStep(idx, 1)} disabled={idx === steps.length - 1} className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
              <button type="button" onClick={() => setSteps((p) => p.filter((x) => x.id !== st.id))} className="p-1 rounded border border-rose-200 text-rose-600 cursor-pointer"><Trash2 className="w-3 h-3" /></button>
            </div>
          </div>
        ))}
      </div>

      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {logs.length > 0 && (
        <div className="p-3 rounded-xl bg-slate-950 text-slate-200 font-mono text-[11px] space-y-0.5">
          {logs.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      )}

      <div className="flex justify-between items-center">
        <span className="text-xs text-slate-500">{files.length} file(s) queued · {steps.filter((s) => s.enabled).length} active step(s)</span>
        <button type="button" disabled={!files.length || busy} onClick={run} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Run Workflow
        </button>
      </div>
    </div>
  );
}

export function PagesPerSheetTool() {
  const [file, setFile] = useState<File | null>(null);
  const [perSheet, setPerSheet] = useState<2 | 4 | 6 | 9>(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const apply = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const cols = perSheet === 2 ? 2 : perSheet === 4 ? 2 : 3;
      const rows = perSheet === 2 ? 1 : perSheet === 4 ? 2 : perSheet === 6 ? 2 : 3;
      const [sheetW, sheetH] = perSheet === 2 || perSheet === 6 ? [PageSizes.A4[1], PageSizes.A4[0]] : PageSizes.A4;
      const embedded = await out.embedPages(src.getPages());
      const pad = 16;
      const cellW = (sheetW - pad * (cols + 1)) / cols;
      const cellH = (sheetH - pad * (rows + 1)) / rows;

      for (let i = 0; i < embedded.length; i += perSheet) {
        const sheet = out.addPage([sheetW, sheetH]);
        for (let j = 0; j < perSheet && i + j < embedded.length; j++) {
          const ep = embedded[i + j];
          const r = Math.floor(j / cols);
          const c = j % cols;
          const sc = Math.min(cellW / ep.width, cellH / ep.height);
          const dw = ep.width * sc;
          const dh = ep.height * sc;
          const x = pad + c * (cellW + pad) + (cellW - dw) / 2;
          const y = sheetH - pad - (r + 1) * cellH - r * pad + (cellH - dh) / 2;
          sheet.drawPage(ep, { x, y, width: dw, height: dh });
        }
      }
      const bytes = await out.save();
      downloadBlob(sanitizeOutputFilename(`${perSheet}up-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setStatus(`Created ${out.getPageCount()} sheet(s) from ${embedded.length} page(s).`);
    } catch (err) {
      setError(err instanceof Error ? `N-up export failed: ${err.message}` : 'Failed to create N-up PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF for N-up imposition'} onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      <div className="flex flex-wrap gap-2">
        {([2, 4, 6, 9] as const).map((n) => (
          <button key={n} type="button" onClick={() => setPerSheet(n)} className={`px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${perSheet === n ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}>{n} pages / sheet</button>
        ))}
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {status && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="w-4 h-4" /> {status}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export N-up PDF</button></div>
    </div>
  );
}

export function PrintPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setBusy(true);
    setError('');
    try {
      const f = files[0];
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const out: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        out.push((await renderPdfPageToCanvas(doc, i, 1.3)).toDataURL('image/png'));
      }
      await doc.cleanup();
      setFile(f);
      setPages(out);
    } catch (err) {
      setError(err instanceof Error ? `Could not prepare PDF for print: ${err.message}` : 'Invalid PDF file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Ready to print: ${file.name} (${pages.length} pages)` : 'Upload PDF to prepare print view'} onFiles={load} disabled={busy} />
      {busy && <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Rendering print preview...</div>}
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {pages.length > 0 && (
        <>
          <div className="flex justify-end gap-2 no-print">
            <button type="button" onClick={() => file && downloadBlob(file.name, file)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">Download Original</button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"><Printer className="w-4 h-4" /> Print PDF</button>
          </div>
          <div className="space-y-4">
            {pages.map((p, i) => <img key={i} src={p} alt={`Page ${i + 1}`} className="w-full max-w-2xl mx-auto rounded shadow border border-slate-200 bg-white" />)}
          </div>
        </>
      )}
    </div>
  );
}

export function CreateBookletTool() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const apply = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const n = src.getPageCount();
      const padded = Math.ceil(n / 4) * 4;
      const out = await PDFDocument.create();
      const embedded = await out.embedPages(src.getPages());
      const [sheetW, sheetH] = [PageSizes.A4[1], PageSizes.A4[0]];

      for (let i = 0; i < padded / 2; i++) {
        const leftIdx = i % 2 === 0 ? padded - 1 - i : i;
        const rightIdx = i % 2 === 0 ? i : padded - 1 - i;
        const pg = out.addPage([sheetW, sheetH]);
        const halfW = sheetW / 2;
        if (leftIdx < n) {
          const ep = embedded[leftIdx];
          const sc = Math.min((halfW - 12) / ep.width, (sheetH - 12) / ep.height);
          pg.drawPage(ep, { x: (halfW - ep.width * sc) / 2, y: (sheetH - ep.height * sc) / 2, width: ep.width * sc, height: ep.height * sc });
        }
        if (rightIdx < n) {
          const ep = embedded[rightIdx];
          const sc = Math.min((halfW - 12) / ep.width, (sheetH - 12) / ep.height);
          pg.drawPage(ep, { x: halfW + (halfW - ep.width * sc) / 2, y: (sheetH - ep.height * sc) / 2, width: ep.width * sc, height: ep.height * sc });
        }
      }
      const bytes = await out.save();
      downloadBlob(sanitizeOutputFilename(`booklet-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setStatus(`Imposed ${n} page(s) into ${out.getPageCount()} duplex spread(s).`);
    } catch (err) {
      setError(err instanceof Error ? `Booklet failed: ${err.message}` : 'Failed to create booklet.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to impose as saddle-stitch booklet'} hint="Pages are padded to a multiple of 4 and arranged duplex-ready in landscape A4" onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {status && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="w-4 h-4" /> {status}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Create Booklet PDF</button></div>
    </div>
  );
}

export function PosterPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [grid, setGrid] = useState<2 | 3>(2);
  const [cutGuides, setCutGuides] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const src = await loadPdfDocument(await file.arrayBuffer());
      const out = await PDFDocument.create();
      for (let p = 1; p <= src.numPages; p++) {
        const c = await renderPdfPageToCanvas(src, p, 2.0);
        const tw = Math.floor(c.width / grid);
        const th = Math.floor(c.height / grid);
        for (let r = 0; r < grid; r++) {
          for (let col = 0; col < grid; col++) {
            const tile = document.createElement('canvas');
            tile.width = tw; tile.height = th;
            tile.getContext('2d')!.drawImage(c, col * tw, r * th, tw, th, 0, 0, tw, th);
            const png = await out.embedPng(tile.toDataURL('image/png'));
            const pg = out.addPage(PageSizes.A4);
            const pad = cutGuides ? 18 : 0;
            const sc = Math.min((pg.getWidth() - pad * 2) / png.width, (pg.getHeight() - pad * 2) / png.height);
            const dw = png.width * sc;
            const dh = png.height * sc;
            const dx = (pg.getWidth() - dw) / 2;
            const dy = (pg.getHeight() - dh) / 2;
            pg.drawImage(png, { x: dx, y: dy, width: dw, height: dh });
            if (cutGuides) {
              pg.drawRectangle({ x: dx, y: dy, width: dw, height: dh, borderColor: rgb(0.55, 0.6, 0.68), borderWidth: 0.75, borderDashArray: [4, 4] });
            }
          }
        }
        c.width = 0; c.height = 0;
      }
      await src.cleanup();
      const bytes = await out.save();
      downloadBlob(sanitizeOutputFilename(`poster-${grid}x${grid}-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Poster tiling failed: ${err.message}` : 'Failed to export poster PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to tile as printable poster'} onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setGrid(2)} className={`px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${grid === 2 ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'}`}>2 × 2 Poster (4 sheets/page)</button>
        <button type="button" onClick={() => setGrid(3)} className={`px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${grid === 3 ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'}`}>3 × 3 Poster (9 sheets/page)</button>
        <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer"><input type="checkbox" checked={cutGuides} onChange={(e) => setCutGuides(e.target.checked)} /> Dashed cut guides</label>
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export Poster PDF</button></div>
    </div>
  );
}

export function HalvePdfPagesTool() {
  const [file, setFile] = useState<File | null>(null);
  const [axis, setAxis] = useState<'vertical' | 'horizontal'>('vertical');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const out = await PDFDocument.create();
      const embedded = await out.embedPages(src.getPages());
      for (const ep of embedded) {
        if (axis === 'vertical') {
          const hw = ep.width / 2;
          const p1 = out.addPage([hw, ep.height]);
          p1.drawPage(ep, { x: 0, y: 0, width: ep.width, height: ep.height });
          const p2 = out.addPage([hw, ep.height]);
          p2.drawPage(ep, { x: -hw, y: 0, width: ep.width, height: ep.height });
        } else {
          const hh = ep.height / 2;
          const p1 = out.addPage([ep.width, hh]);
          p1.drawPage(ep, { x: 0, y: -hh, width: ep.width, height: ep.height });
          const p2 = out.addPage([ep.width, hh]);
          p2.drawPage(ep, { x: 0, y: 0, width: ep.width, height: ep.height });
        }
      }
      const bytes = await out.save();
      downloadBlob(sanitizeOutputFilename(`halved-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Halve failed: ${err.message}` : 'Failed to split PDF pages.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to split each page in half'} onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setAxis('vertical')} className={`px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${axis === 'vertical' ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'}`}>Split Vertically (Left / Right)</button>
        <button type="button" onClick={() => setAxis('horizontal')} className={`px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${axis === 'horizontal' ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'border-slate-200 dark:border-slate-700'}`}>Split Horizontally (Top / Bottom)</button>
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Split Pages &amp; Download</button></div>
    </div>
  );
}

export function BookmarkPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [items, setItems] = useState<{ title: string; page: number }[]>([
    { title: 'Introduction', page: 1 },
    { title: 'Main Content', page: 2 },
  ]);
  const [error, setError] = useState('');

  const handleLoad = async (fs: File[]) => {
    setError('');
    try {
      const f = fs[0];
      const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
      setFile(f);
      setPageCount(doc.getPageCount());
    } catch (err) {
      setError(err instanceof Error ? `Could not load PDF: ${err.message}` : 'Invalid PDF file.');
    }
  };

  const apply = async () => {
    if (!file) return;
    setError('');
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const total = src.getPageCount();
      const out = await PDFDocument.create();
      const toc = out.addPage(PageSizes.A4);
      const fontBold = await out.embedFont(StandardFonts.HelveticaBold);
      const font = await out.embedFont(StandardFonts.Helvetica);
      toc.drawText('Table of Contents / Bookmarks', { x: 48, y: toc.getHeight() - 60, size: 20, font: fontBold, color: rgb(0.08, 0.12, 0.2) });
      items.forEach((it, idx) => {
        const y = toc.getHeight() - 104 - idx * 24;
        if (y > 48) {
          const clampedPage = Math.max(1, Math.min(total, it.page || 1));
          toc.drawText(`${(it.title || 'Section').replace(/[^\x20-\x7E]/g, '?')}`, { x: 48, y, size: 12, font });
          toc.drawText(`Page ${clampedPage}`, { x: toc.getWidth() - 96, y, size: 12, font: fontBold, color: rgb(0.15, 0.35, 0.65) });
        }
      });
      const copied = await out.copyPages(src, src.getPageIndices());
      copied.forEach((p) => out.addPage(p));
      const bytes = await out.save();
      downloadBlob(sanitizeOutputFilename(`bookmarked-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Bookmark export failed: ${err.message}` : 'Failed to export bookmarked PDF.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name} (${pageCount} pages)` : 'Upload PDF to add a Table of Contents / Bookmark page'} onFiles={handleLoad} />
      <div className="space-y-2">
        {items.map((it, idx) => (
          <div key={idx} className="flex gap-2">
            <input value={it.title} onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))} placeholder="Bookmark title" className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs" />
            <input type="number" min={1} max={pageCount || 9999} value={it.page} onChange={(e) => setItems((p) => p.map((x, i) => (i === idx ? { ...x, page: Number(e.target.value) || 1 } : x)))} className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs tabular-nums" />
            <button type="button" onClick={() => setItems((p) => p.filter((_, i) => i !== idx))} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
        <button type="button" onClick={() => setItems((p) => [...p, { title: 'New Section', page: Math.min(pageCount || 999, p.length + 1) }])} className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 cursor-pointer"><Plus className="w-3.5 h-3.5" /> Add Bookmark</button>
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"><Download className="w-4 h-4" /> Export Bookmarked PDF</button></div>
    </div>
  );
}

export function ExtractPdfImagesTool() {
  const [images, setImages] = useState<{ name: string; url: string; size: number }[]>([]);
  const [scale, setScale] = useState(1.8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setBusy(true);
    setError('');
    try {
      const f = files[0];
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const out: { name: string; url: string; size: number }[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const c = await renderPdfPageToCanvas(doc, i, scale);
        const url = c.toDataURL('image/png');
        out.push({ name: `page-${i}.png`, url, size: Math.round((url.length * 3) / 4) });
        c.width = 0; c.height = 0;
      }
      await doc.cleanup();
      setImages(out);
    } catch (err) {
      setError(err instanceof Error ? `Image extraction failed: ${err.message}` : 'Could not read PDF file.');
    } finally {
      setBusy(false);
    }
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    for (const im of images) {
      zip.file(im.name, im.url.split(',')[1], { base64: true });
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob('extracted-pdf-images.zip', blob);
  };

  const downloadOne = async (im: { name: string; url: string }) => {
    const res = await fetch(im.url);
    downloadBlob(im.name, await res.blob());
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-xs">
        <span className="font-medium text-slate-600 dark:text-slate-300">Render Quality:</span>
        <select value={scale} onChange={(e) => setScale(Number(e.target.value))} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
          <option value={1}>Standard (1×)</option>
          <option value={1.8}>High (1.8×)</option>
          <option value={2.5}>Ultra (2.5×)</option>
        </select>
      </div>
      <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to extract high-resolution page images" onFiles={load} disabled={busy} />
      {busy && <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Rendering PNG snapshots...</div>}
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {images.length > 0 && (
        <>
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-500 tabular-nums">{images.length} PNG snapshot(s) ready</span>
            <button type="button" onClick={downloadZip} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" /> Download All (ZIP)</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {images.map((im) => (
              <div key={im.name} className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5">
                <img src={im.url} alt={im.name} className="w-full rounded bg-slate-50" />
                <div className="flex items-center justify-between text-[11px] gap-1">
                  <span className="truncate font-medium">{im.name}</span>
                  <button type="button" onClick={() => downloadOne(im)} className="text-blue-600 hover:underline shrink-0 cursor-pointer">Save</button>
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">{formatBytes(im.size)}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function CopyFromPdfTool() {
  const [pages, setPages] = useState<string[]>([]);
  const [copied, setCopied] = useState<string>('');
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setError('');
    try {
      const doc = await loadPdfDocument(await files[0].arrayBuffer());
      const parts: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        parts.push(await extractPdfPageText(doc, i));
      }
      await doc.cleanup();
      setPages(parts);
    } catch (err) {
      setError(err instanceof Error ? `Could not extract text: ${err.message}` : 'Invalid PDF file.');
    }
  };

  const fullText = pages.map((p, i) => `--- Page ${i + 1} ---\n${p}`).join('\n\n');
  const wordCount = fullText.trim() ? fullText.trim().split(/\s+/).length : 0;

  const copy = async (id: string, val: string) => {
    await navigator.clipboard?.writeText(val);
    setCopied(id);
    setTimeout(() => setCopied(''), 1500);
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to extract & copy all text" onFiles={load} />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {pages.length > 0 && (
        <>
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
            <span className="text-slate-500 tabular-nums">{pages.length} page(s) · {wordCount.toLocaleString()} words · {fullText.length.toLocaleString()} chars</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => copy('all', fullText)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium cursor-pointer">
                {copied === 'all' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />} Copy All
              </button>
              <button type="button" onClick={() => downloadTextFile('extracted-text.txt', fullText)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-medium cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Download TXT
              </button>
            </div>
          </div>
          <div className="space-y-3 max-h-[540px] overflow-auto">
            {pages.map((p, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs">
                  <span className="font-semibold">Page {idx + 1}</span>
                  <button type="button" onClick={() => copy(`p-${idx}`, p)} className="inline-flex items-center gap-1 text-blue-600 hover:underline cursor-pointer">
                    {copied === `p-${idx}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />} {copied === `p-${idx}` ? 'Copied' : 'Copy page'}
                  </button>
                </div>
                <pre className="p-3 text-xs font-mono whitespace-pre-wrap text-slate-700 dark:text-slate-300 max-h-48 overflow-auto">{p || '(No selectable text on this page)'}</pre>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
