import { useState, useRef, type PointerEvent, type MouseEvent } from 'react';
import { PDFDocument, StandardFonts, rgb, degrees, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } from 'pdf-lib';
import { Download, Loader2, Eraser, Plus, Trash2, CheckCircle2, Undo2 } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';
import { downloadBlob } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

function hexToRgb(hex: string) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return rgb(Number.isFinite(r) ? r : 0, Number.isFinite(g) ? g : 0, Number.isFinite(b) ? b : 0);
}

function pdfSafe(s: string) {
  return s.replace(/[^\x20-\x7E]/g, '?');
}

function parsePageRange(spec: string, totalPages: number): Set<number> {
  const trimmed = spec.trim();
  const out = new Set<number>();
  if (!trimmed) {
    for (let i = 0; i < totalPages; i++) out.add(i);
    return out;
  }
  for (const part of trimmed.split(',')) {
    const seg = part.trim();
    const rangeMatch = seg.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const a = Math.max(1, parseInt(rangeMatch[1], 10));
      const b = Math.min(totalPages, parseInt(rangeMatch[2], 10));
      for (let p = Math.min(a, b); p <= Math.max(a, b); p++) out.add(p - 1);
    } else if (/^\d+$/.test(seg)) {
      const p = parseInt(seg, 10);
      if (p >= 1 && p <= totalPages) out.add(p - 1);
    }
  }
  if (out.size === 0) {
    for (let i = 0; i < totalPages; i++) out.add(i);
  }
  return out;
}

const STAMP_OPTIONS = ['APPROVED', 'DRAFT', 'CONFIDENTIAL', 'PAID', 'REVIEWED', 'VOID'] as const;

type MarkKind = 'draw' | 'highlight' | 'box' | 'note' | 'text' | 'stamp';

interface AnnotationMark {
  type: MarkKind;
  color: string;
  thickness: number;
  pts?: [number, number][];
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  text?: string;
}

export function AnnotatePdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [mode, setMode] = useState<MarkKind>('draw');
  const [color, setColor] = useState('#ef4444');
  const [noteText, setNoteText] = useState('Review this section');
  const [stampText, setStampText] = useState<(typeof STAMP_OPTIONS)[number]>('APPROVED');
  const [thickness, setThickness] = useState(3);
  const [marks, setMarks] = useState<Record<number, AnnotationMark[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const drawingRef = useRef(false);
  const startRef = useRef<[number, number] | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const load = async (files: File[]) => {
    setError('');
    try {
      const f = files[0];
      if (!f) return;
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const imgs: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const c = await renderPdfPageToCanvas(doc, i, 1.25);
        imgs.push(c.toDataURL('image/png'));
      }
      await doc.cleanup();
      setFile(f);
      setPages(imgs);
      setActiveIdx(0);
      setMarks({});
    } catch (err) {
      setError(err instanceof Error ? `Could not load PDF: ${err.message}` : 'Could not load PDF file. It may be corrupted or encrypted.');
    }
  };

  const getRel = (e: PointerEvent | MouseEvent): [number, number] => {
    const rect = overlayRef.current!.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    ];
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!overlayRef.current) return;
    const [x, y] = getRel(e);
    if (mode === 'note' || mode === 'text' || mode === 'stamp') {
      setMarks((prev) => ({
        ...prev,
        [activeIdx]: [
          ...(prev[activeIdx] || []),
          {
            type: mode,
            color: mode === 'stamp' ? '#b91c1c' : color,
            thickness,
            x,
            y,
            text: mode === 'stamp' ? stampText : noteText || (mode === 'note' ? 'Note' : 'Text'),
          },
        ],
      }));
      return;
    }
    drawingRef.current = true;
    startRef.current = [x, y];
    if (mode === 'draw') {
      setMarks((prev) => ({
        ...prev,
        [activeIdx]: [...(prev[activeIdx] || []), { type: 'draw', color, thickness, pts: [[x, y]] }],
      }));
    } else {
      setMarks((prev) => ({
        ...prev,
        [activeIdx]: [...(prev[activeIdx] || []), { type: mode, color, thickness, x, y, w: 0, h: 0 }],
      }));
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!drawingRef.current || !overlayRef.current) return;
    const [x, y] = getRel(e);
    setMarks((prev) => {
      const list = [...(prev[activeIdx] || [])];
      const last = list[list.length - 1];
      if (!last) return prev;
      if (last.type === 'draw' && last.pts) {
        list[list.length - 1] = { ...last, pts: [...last.pts, [x, y]] };
      } else if (startRef.current) {
        const [sx, sy] = startRef.current;
        list[list.length - 1] = { ...last, x: Math.min(sx, x), y: Math.min(sy, y), w: Math.abs(x - sx), h: Math.abs(y - sy) };
      }
      return { ...prev, [activeIdx]: list };
    });
  };

  const undoLast = () => {
    setMarks((prev) => {
      const list = prev[activeIdx] || [];
      if (list.length === 0) return prev;
      return { ...prev, [activeIdx]: list.slice(0, -1) };
    });
  };

  const exportPdf = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      const pdfPages = pdfDoc.getPages();

      for (let i = 0; i < pdfPages.length; i++) {
        const list = marks[i] || [];
        if (!list.length) continue;
        const page = pdfPages[i];
        const { width, height } = page.getSize();
        for (const m of list) {
          const col = hexToRgb(m.color);
          if (m.type === 'draw' && m.pts && m.pts.length > 1) {
            for (let k = 1; k < m.pts.length; k++) {
              page.drawLine({
                start: { x: m.pts[k - 1][0] * width, y: (1 - m.pts[k - 1][1]) * height },
                end: { x: m.pts[k][0] * width, y: (1 - m.pts[k][1]) * height },
                thickness: m.thickness,
                color: col,
              });
            }
          } else if (m.type === 'highlight' && m.x !== undefined && m.y !== undefined) {
            page.drawRectangle({
              x: m.x * width,
              y: (1 - m.y - (m.h || 0)) * height,
              width: (m.w || 0) * width,
              height: (m.h || 0) * height,
              color: col,
              opacity: 0.3,
            });
          } else if (m.type === 'box' && m.x !== undefined && m.y !== undefined) {
            page.drawRectangle({
              x: m.x * width,
              y: (1 - m.y - (m.h || 0)) * height,
              width: (m.w || 0) * width,
              height: (m.h || 0) * height,
              borderColor: col,
              borderWidth: m.thickness,
            });
          } else if (m.type === 'text' && m.x !== undefined && m.y !== undefined) {
            page.drawText(pdfSafe(m.text || 'Text').slice(0, 64), {
              x: m.x * width,
              y: (1 - m.y) * height - 12,
              size: Math.max(10, m.thickness * 4),
              font,
              color: col,
            });
          } else if (m.type === 'stamp' && m.x !== undefined && m.y !== undefined) {
            const label = pdfSafe(m.text || 'APPROVED');
            const w = label.length * 8.5 + 24;
            const px = m.x * width;
            const py = (1 - m.y) * height - 26;
            page.drawRectangle({
              x: px,
              y: py,
              width: w,
              height: 28,
              borderColor: col,
              borderWidth: 2.5,
              opacity: 0.9,
              rotate: degrees(-12),
            });
            page.drawText(label, {
              x: px + 11,
              y: py + 9,
              size: 12,
              font,
              color: col,
              opacity: 0.9,
              rotate: degrees(-12),
            });
          } else if (m.type === 'note' && m.x !== undefined && m.y !== undefined) {
            page.drawRectangle({
              x: m.x * width,
              y: (1 - m.y) * height - 20,
              width: Math.min(220, Math.max(80, (m.text?.length || 4) * 6.5 + 16)),
              height: 22,
              color: rgb(1, 0.96, 0.72),
              borderColor: rgb(0.85, 0.65, 0.1),
              borderWidth: 1,
            });
            page.drawText(pdfSafe(m.text || 'Note').slice(0, 40), {
              x: m.x * width + 6,
              y: (1 - m.y) * height - 13,
              size: 10,
              font,
              color: rgb(0.1, 0.1, 0.1),
            });
          }
        }
      }

      const bytes = await pdfDoc.save();
      downloadBlob(sanitizeOutputFilename(`annotated-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Failed to save annotated PDF: ${err.message}` : 'Failed to save annotated PDF.');
    } finally {
      setBusy(false);
    }
  };

  const activeMarks = marks[activeIdx] || [];

  return (
    <div className="space-y-4">
      {!file ? (
        <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to annotate" hint="Draw, highlight, box, add text, sticky notes, or stamps directly on pages" onFiles={load} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['draw', 'highlight', 'box', 'text', 'note', 'stamp'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setMode(t)} className={`px-2.5 py-1.5 rounded-lg text-xs font-medium capitalize border cursor-pointer ${mode === t ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}>
                  {t}
                </button>
              ))}
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer" />
              <input type="range" min={1} max={10} value={thickness} onChange={(e) => setThickness(Number(e.target.value))} className="w-20 accent-slate-900" title="Stroke / text size" />
              {(mode === 'note' || mode === 'text') && <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder={mode === 'note' ? 'Note text' : 'Label text'} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-40" />}
              {mode === 'stamp' && (
                <select value={stampText} onChange={(e) => setStampText(e.target.value as (typeof STAMP_OPTIONS)[number])} className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                  {STAMP_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={undoLast} disabled={activeMarks.length === 0} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-40 cursor-pointer"><Undo2 className="w-3.5 h-3.5" /> Undo</button>
              <button type="button" onClick={() => setMarks((p) => ({ ...p, [activeIdx]: [] }))} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"><Eraser className="w-3.5 h-3.5" /> Clear</button>
              <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer">
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />} Save Annotated PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-2 flex lg:flex-col gap-2 overflow-auto max-h-[540px]">
              {pages.map((p, idx) => (
                <button key={idx} type="button" onClick={() => setActiveIdx(idx)} className={`shrink-0 rounded-lg border-2 p-1 cursor-pointer ${activeIdx === idx ? 'border-blue-600' : 'border-slate-200 dark:border-slate-700'}`}>
                  <img src={p} alt={`Page ${idx + 1}`} className="w-20 lg:w-full rounded" />
                  <div className="text-[10px] text-center mt-0.5 text-slate-500">Page {idx + 1}</div>
                </button>
              ))}
            </div>
            <div className="lg:col-span-10 flex justify-center p-4 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div
                ref={overlayRef}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => { drawingRef.current = false; startRef.current = null; }}
                onPointerLeave={() => { drawingRef.current = false; startRef.current = null; }}
                className="relative inline-block touch-none select-none cursor-crosshair shadow-md rounded overflow-hidden bg-white"
              >
                <img src={pages[activeIdx]} alt={`Active page ${activeIdx + 1}`} draggable={false} className="max-w-full max-h-[540px] block" />
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {activeMarks.map((m, idx) => {
                    if (m.type === 'draw' && m.pts) {
                      const d = m.pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x * 100} ${y * 100}`).join(' ');
                      return <path key={idx} d={d} fill="none" stroke={m.color} strokeWidth={m.thickness * 0.25} strokeLinecap="round" strokeLinejoin="round" />;
                    }
                    if (m.type === 'highlight' && m.x !== undefined && m.y !== undefined) {
                      return <rect key={idx} x={m.x * 100} y={m.y * 100} width={(m.w || 0) * 100} height={(m.h || 0) * 100} fill={m.color} fillOpacity={0.32} />;
                    }
                    if (m.type === 'box' && m.x !== undefined && m.y !== undefined) {
                      return <rect key={idx} x={m.x * 100} y={m.y * 100} width={(m.w || 0) * 100} height={(m.h || 0) * 100} fill="none" stroke={m.color} strokeWidth={m.thickness * 0.22} />;
                    }
                    return null;
                  })}
                </svg>
                {activeMarks.filter((m) => m.type === 'note').map((m, idx) => (
                  <div key={`n-${idx}`} style={{ left: `${(m.x || 0) * 100}%`, top: `${(m.y || 0) * 100}%` }} className="absolute px-2 py-0.5 rounded bg-amber-100 border border-amber-400 text-[10px] font-medium text-slate-900 shadow-xs pointer-events-none">
                    {m.text}
                  </div>
                ))}
                {activeMarks.filter((m) => m.type === 'text').map((m, idx) => (
                  <div key={`t-${idx}`} style={{ left: `${(m.x || 0) * 100}%`, top: `${(m.y || 0) * 100}%`, color: m.color }} className="absolute text-xs font-bold pointer-events-none">
                    {m.text}
                  </div>
                ))}
                {activeMarks.filter((m) => m.type === 'stamp').map((m, idx) => (
                  <div key={`s-${idx}`} style={{ left: `${(m.x || 0) * 100}%`, top: `${(m.y || 0) * 100}%`, transform: 'rotate(-12deg)' }} className="absolute px-2.5 py-1 border-2 border-red-700 text-red-700 text-xs font-extrabold tracking-widest uppercase rounded-sm bg-white/75 pointer-events-none">
                    {m.text}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
    </div>
  );
}

interface ParsedField {
  name: string;
  kind: 'text' | 'checkbox' | 'dropdown' | 'radio';
  options?: string[];
  value: string | boolean;
}

export function FillOutPdfTool() {
  const [file, setFile] = useState<File | null>(null);
  const [fields, setFields] = useState<ParsedField[]>([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [flatten, setFlatten] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const load = async (files: File[]) => {
    setError('');
    setDone(false);
    try {
      const f = files[0];
      if (!f) return;
      const buf = await f.arrayBuffer();
      const doc = await PDFDocument.load(buf.slice(0), { ignoreEncryption: true });
      const form = doc.getForm();
      const raw = form.getFields();
      const parsed: ParsedField[] = raw.map((fld) => {
        const name = fld.getName();
        if (fld instanceof PDFCheckBox) {
          return { name, kind: 'checkbox', value: fld.isChecked() };
        }
        if (fld instanceof PDFDropdown) {
          return { name, kind: 'dropdown', options: fld.getOptions(), value: fld.getSelected()[0] || '' };
        }
        if (fld instanceof PDFRadioGroup) {
          return { name, kind: 'radio', options: fld.getOptions(), value: fld.getSelected() || '' };
        }
        if (fld instanceof PDFTextField) {
          return { name, kind: 'text', value: fld.getText() || '' };
        }
        return { name, kind: 'text', value: '' };
      });
      // Render first page preview safely
      try {
        const pdoc = await loadPdfDocument(buf.slice(0));
        const c = await renderPdfPageToCanvas(pdoc, 1, 0.9);
        setPreviewUrl(c.toDataURL('image/png'));
        await pdoc.cleanup();
      } catch {
        setPreviewUrl('');
      }
      setFile(f);
      setFields(parsed);
    } catch (err) {
      setError(err instanceof Error ? `Could not read form fields: ${err.message}` : 'Could not read form fields from this PDF.');
    }
  };

  const save = async () => {
    if (!file) return;
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const form = doc.getForm();
      for (const f of fields) {
        try {
          if (f.kind === 'checkbox') {
            const cb = form.getCheckBox(f.name);
            if (f.value) cb.check();
            else cb.uncheck();
          } else if (f.kind === 'dropdown') {
            if (typeof f.value === 'string' && f.value) form.getDropdown(f.name).select(f.value);
          } else if (f.kind === 'radio') {
            if (typeof f.value === 'string' && f.value) form.getRadioGroup(f.name).select(f.value);
          } else {
            form.getTextField(f.name).setText(pdfSafe(String(f.value)));
          }
        } catch {
          // skip incompatible field
        }
      }
      if (flatten) form.flatten();
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`filled-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? `Could not save filled PDF: ${err.message}` : 'Could not save filled PDF.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Upload a fillable PDF form" hint="Reads interactive AcroForm fields with page preview for filling and flattening" onFiles={load} />
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      {file && fields.length === 0 && (
        <p className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm text-amber-800 dark:text-amber-200">
          This PDF has no interactive AcroForm fields. Use <strong>Make PDF fillable</strong> to add fillable fields first.
        </p>
      )}
      {fields.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fields.map((f, idx) => (
                <div key={f.name} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">{f.name}</label>
                  {f.kind === 'checkbox' ? (
                    <label className="inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(f.value)} onChange={(e) => setFields((p) => p.map((x, i) => (i === idx ? { ...x, value: e.target.checked } : x)))} /> Checked</label>
                  ) : f.kind === 'dropdown' || f.kind === 'radio' ? (
                    <select value={String(f.value)} onChange={(e) => setFields((p) => p.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
                      <option value="">— Select —</option>
                      {(f.options || []).map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input value={String(f.value)} onChange={(e) => setFields((p) => p.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} /> Flatten fields after filling (make non-editable)</label>
              <button type="button" onClick={save} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"><Download className="w-4 h-4" /> Save Filled PDF</button>
            </div>
            {done && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Filled PDF downloaded.</p>}
          </div>
          {previewUrl && (
            <div className="lg:col-span-5 p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex justify-center">
              <img src={previewUrl} alt="Form page 1 preview" className="max-w-full max-h-[460px] rounded shadow bg-white" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface PlacedField {
  id: string;
  pageIdx: number;
  type: 'text' | 'checkbox' | 'dropdown';
  label: string;
  xPct: number;
  yPct: number;
  wPct: number;
  options: string;
}

export function MakePdfFillableTool() {
  const [file, setFile] = useState<File | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [newType, setNewType] = useState<'text' | 'checkbox' | 'dropdown'>('text');
  const [fields, setFields] = useState<PlacedField[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setError('');
    try {
      const f = files[0];
      if (!f) return;
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const list: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        list.push((await renderPdfPageToCanvas(doc, i, 1.1)).toDataURL('image/png'));
      }
      await doc.cleanup();
      setFile(f);
      setPreviews(list);
      setPageIdx(0);
      setFields([]);
    } catch (err) {
      setError(err instanceof Error ? `Could not load PDF: ${err.message}` : 'Could not load PDF file.');
    }
  };

  const onCanvasClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setFields((prev) => [
      ...prev,
      {
        id: `f-${Date.now()}-${Math.random()}`,
        pageIdx,
        type: newType,
        label: `${newType}_${prev.length + 1}`,
        xPct: Math.min(82, Math.max(0, xPct)),
        yPct: Math.min(92, Math.max(0, yPct)),
        wPct: newType === 'checkbox' ? 5 : 28,
        options: 'Option A, Option B',
      },
    ]);
  };

  const exportFillable = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const form = doc.getForm();
      const pages = doc.getPages();
      const usedNames = new Set<string>(form.getFields().map((f) => f.getName()));

      for (let i = 0; i < fields.length; i++) {
        const f = fields[i];
        const pg = pages[f.pageIdx];
        if (!pg) continue;
        const { width, height } = pg.getSize();
        const x = (f.xPct / 100) * width;
        const y = height - (f.yPct / 100) * height - 20;
        let safeName = pdfSafe(f.label).replace(/[^a-zA-Z0-9_]/g, '_') || `field_${i + 1}`;
        while (usedNames.has(safeName)) safeName = `${safeName}_${i + 1}`;
        usedNames.add(safeName);

        if (f.type === 'checkbox') {
          form.createCheckBox(safeName).addToPage(pg, { x, y, width: 16, height: 16 });
        } else if (f.type === 'dropdown') {
          const dd = form.createDropdown(safeName);
          const opts = f.options.split(',').map((s) => pdfSafe(s.trim())).filter(Boolean);
          dd.addOptions(opts.length ? opts : ['Option A', 'Option B']);
          dd.addToPage(pg, { x, y, width: (f.wPct / 100) * width, height: 22 });
        } else {
          form.createTextField(safeName).addToPage(pg, { x, y, width: (f.wPct / 100) * width, height: 22 });
        }
      }
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`fillable-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Could not create fillable PDF: ${err.message}` : 'Failed to save fillable PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {!file ? (
        <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to add fillable form fields" hint="Click anywhere on a page preview to place interactive AcroForm fields" onFiles={load} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">Click page to add:</span>
              {(['text', 'checkbox', 'dropdown'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setNewType(t)} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs capitalize border cursor-pointer ${newType === t ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}>
                  <Plus className="w-3 h-3" /> {t}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy || fields.length === 0} onClick={exportFillable} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-50 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Save Fillable PDF ({fields.length})
            </button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 flex justify-center p-3 rounded-xl bg-slate-100 dark:bg-slate-950">
              <div onClick={onCanvasClick} className="relative inline-block cursor-crosshair shadow bg-white">
                <img src={previews[pageIdx]} alt="PDF page" className="max-w-full max-h-[520px] block" />
                {fields.filter((f) => f.pageIdx === pageIdx).map((f) => (
                  <div key={f.id} style={{ left: `${f.xPct}%`, top: `${f.yPct}%`, width: `${f.wPct}%` }} className="absolute h-5 border-2 border-blue-600 bg-blue-100/70 rounded-[2px] text-[9px] font-mono text-blue-900 px-1 truncate pointer-events-none">
                    {f.label}
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-4 space-y-2 max-h-[520px] overflow-auto">
              {fields.map((f) => (
                <div key={f.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <input value={f.label} onChange={(e) => setFields((p) => p.map((x) => (x.id === f.id ? { ...x, label: e.target.value } : x)))} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex-1 text-xs" />
                    <button type="button" onClick={() => setFields((p) => p.filter((x) => x.id !== f.id))} className="text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                  {f.type === 'dropdown' && <input value={f.options} onChange={(e) => setFields((p) => p.map((x) => (x.id === f.id ? { ...x, options: e.target.value } : x)))} placeholder="Options (comma-separated)" className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]" />}
                </div>
              ))}
              {previews.length > 1 && (
                <div className="flex flex-wrap gap-1 pt-2">
                  {previews.map((_, i) => <button key={i} type="button" onClick={() => setPageIdx(i)} className={`px-2 py-1 rounded text-xs cursor-pointer ${pageIdx === i ? 'bg-slate-900 text-white' : 'border border-slate-200'}`}>P{i + 1}</button>)}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
    </div>
  );
}

export function AddWatermarkTool() {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(44);
  const [opacity, setOpacity] = useState(0.25);
  const [angle, setAngle] = useState(45);
  const [color, setColor] = useState('#334155');
  const [position, setPosition] = useState<'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'tiled'>('center');
  const [pageRange, setPageRange] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    if (!text.trim()) { setError('Please enter watermark text.'); return; }
    setBusy(true);
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const col = hexToRgb(color);
      const safe = pdfSafe(text.trim());
      const pages = doc.getPages();
      const targetSet = parsePageRange(pageRange, pages.length);

      pages.forEach((page, idx) => {
        if (!targetSet.has(idx)) return;
        const { width, height } = page.getSize();
        const tw = font.widthOfTextAtSize(safe, fontSize);
        if (position === 'tiled') {
          for (let x = 60; x < width; x += 220) {
            for (let y = 60; y < height; y += 180) {
              page.drawText(safe, { x, y, size: Math.round(fontSize * 0.55), font, color: col, opacity, rotate: degrees(angle) });
            }
          }
        } else {
          let x = (width - tw * Math.cos((angle * Math.PI) / 180)) / 2;
          let y = height / 2;
          if (position === 'top-left') { x = 36; y = height - fontSize - 28; }
          if (position === 'top-right') { x = Math.max(36, width - tw - 36); y = height - fontSize - 28; }
          if (position === 'bottom-left') { x = 36; y = 36; }
          if (position === 'bottom-right') { x = Math.max(36, width - tw - 36); y = 36; }
          page.drawText(safe, { x, y, size: fontSize, font, color: col, opacity, rotate: degrees(position === 'center' ? angle : 0) });
        }
      });
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`watermarked-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Watermark failed: ${err.message}` : 'Failed to apply watermark.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to add watermark'} onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
        <label className="col-span-2 text-xs font-medium space-y-1">Watermark Text<input value={text} onChange={(e) => setText(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" /></label>
        <label className="text-xs font-medium space-y-1">Position<select value={position} onChange={(e) => setPosition(e.target.value as typeof position)} className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"><option value="center">Center (Angled)</option><option value="tiled">Tiled Grid</option><option value="top-left">Top Left</option><option value="top-right">Top Right</option><option value="bottom-left">Bottom Left</option><option value="bottom-right">Bottom Right</option></select></label>
        <label className="text-xs font-medium space-y-1">Page Range<input value={pageRange} onChange={(e) => setPageRange(e.target.value)} placeholder="All (e.g. 1-3,5)" className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" /></label>
        <label className="text-xs font-medium space-y-1">Size ({fontSize}pt)<input type="range" min={14} max={96} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full mt-2" /></label>
        <label className="text-xs font-medium space-y-1">Opacity ({Math.round(opacity * 100)}%)<input type="range" min={0.05} max={0.95} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full mt-2" /></label>
        <label className="text-xs font-medium space-y-1">Angle ({angle}°)<input type="range" min={-90} max={90} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-full mt-2" /></label>
        <label className="text-xs font-medium space-y-1">Color<input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-full h-9 rounded cursor-pointer" /></label>
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"><Download className="w-4 h-4" /> Apply Watermark & Download</button></div>
    </div>
  );
}

export function AddPageNumbersTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pos, setPos] = useState<'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left'>('bottom-center');
  const [format, setFormat] = useState<'n' | 'page-n' | 'n-of-total' | 'page-n-of-total'>('n-of-total');
  const [startNum, setStartNum] = useState(1);
  const [skipFirst, setSkipFirst] = useState(false);
  const [pageRange, setPageRange] = useState('');
  const [fontSize, setFontSize] = useState(10);
  const [opacity, setOpacity] = useState(0.9);
  const [color, setColor] = useState('#334155');
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const total = pages.length;
      const col = hexToRgb(color);
      const targetSet = parsePageRange(pageRange, total);
      pages.forEach((pg, idx) => {
        if (!targetSet.has(idx)) return;
        if (skipFirst && idx === 0) return;
        const n = startNum + idx;
        const label =
          format === 'n' ? `${n}` : format === 'page-n' ? `Page ${n}` : format === 'n-of-total' ? `${n} / ${total + startNum - 1}` : `Page ${n} of ${total + startNum - 1}`;
        const { width, height } = pg.getSize();
        const tw = font.widthOfTextAtSize(label, fontSize);
        const x = pos.includes('left') ? 28 : pos.includes('right') ? width - tw - 28 : (width - tw) / 2;
        const y = pos.includes('top') ? height - 24 : 18;
        pg.drawText(label, { x, y, size: fontSize, font, color: col, opacity });
      });
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`numbered-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Failed to add page numbers: ${err.message}` : 'Failed to process PDF.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to add page numbers'} onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
        <label className="text-xs font-medium space-y-1">Position<select value={pos} onChange={(e) => setPos(e.target.value as typeof pos)} className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"><option value="bottom-center">Bottom Center</option><option value="bottom-right">Bottom Right</option><option value="bottom-left">Bottom Left</option><option value="top-center">Top Center</option><option value="top-right">Top Right</option><option value="top-left">Top Left</option></select></label>
        <label className="text-xs font-medium space-y-1">Format<select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"><option value="n">1, 2, 3</option><option value="page-n">Page 1</option><option value="n-of-total">1 / N</option><option value="page-n-of-total">Page 1 of N</option></select></label>
        <label className="text-xs font-medium space-y-1">Start At<input type="number" min={1} value={startNum} onChange={(e) => setStartNum(Number(e.target.value) || 1)} className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" /></label>
        <label className="text-xs font-medium space-y-1">Page Range<input value={pageRange} onChange={(e) => setPageRange(e.target.value)} placeholder="All (e.g. 2-5)" className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" /></label>
        <label className="text-xs font-medium space-y-1">Font Size ({fontSize}pt)<input type="range" min={8} max={24} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full mt-2" /></label>
        <label className="text-xs font-medium space-y-1">Opacity ({Math.round(opacity * 100)}%)<input type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full mt-2" /></label>
        <label className="text-xs font-medium space-y-1">Color<input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-full h-9 rounded cursor-pointer" /></label>
        <label className="inline-flex items-center gap-2 text-xs pt-5 cursor-pointer"><input type="checkbox" checked={skipFirst} onChange={(e) => setSkipFirst(e.target.checked)} /> Skip page 1</label>
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"><Download className="w-4 h-4" /> Add Page Numbers</button></div>
    </div>
  );
}

export function AddHeaderFooterTool() {
  const [file, setFile] = useState<File | null>(null);
  const [hLeft, setHLeft] = useState('QUANG TOOLBOX');
  const [hCenter, setHCenter] = useState('');
  const [hRight, setHRight] = useState('{date}');
  const [fLeft, setFLeft] = useState('Confidential');
  const [fCenter, setFCenter] = useState('');
  const [fRight, setFRight] = useState('Page {page} / {total}');
  const [pageRange, setPageRange] = useState('');
  const [divider, setDivider] = useState(true);
  const [fontSize, setFontSize] = useState(9);
  const [opacity, setOpacity] = useState(0.9);
  const [color, setColor] = useState('#475569');
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const targetSet = parsePageRange(pageRange, pages.length);
      const col = hexToRgb(color);
      const today = new Date().toISOString().slice(0, 10);
      const fmt = (tpl: string, p: number) => pdfSafe(tpl.replace(/\{page\}/g, String(p)).replace(/\{total\}/g, String(pages.length)).replace(/\{date\}/g, today));

      pages.forEach((pg, idx) => {
        if (!targetSet.has(idx)) return;
        const { width, height } = pg.getSize();
        const drawRow = (left: string, center: string, right: string, y: number) => {
          if (left) pg.drawText(fmt(left, idx + 1), { x: 28, y, size: fontSize, font, color: col, opacity });
          if (center) {
            const s = fmt(center, idx + 1);
            pg.drawText(s, { x: (width - font.widthOfTextAtSize(s, fontSize)) / 2, y, size: fontSize, font, color: col, opacity });
          }
          if (right) {
            const s = fmt(right, idx + 1);
            pg.drawText(s, { x: width - font.widthOfTextAtSize(s, fontSize) - 28, y, size: fontSize, font, color: col, opacity });
          }
        };
        drawRow(hLeft, hCenter, hRight, height - 22);
        drawRow(fLeft, fCenter, fRight, 16);
        if (divider) {
          if (hLeft || hCenter || hRight) pg.drawLine({ start: { x: 28, y: height - 28 }, end: { x: width - 28, y: height - 28 }, thickness: 0.5, color: rgb(0.8, 0.84, 0.88), opacity });
          if (fLeft || fCenter || fRight) pg.drawLine({ start: { x: 28, y: 28 }, end: { x: width - 28, y: 28 }, thickness: 0.5, color: rgb(0.8, 0.84, 0.88), opacity });
        }
      });
      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`header-footer-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? `Failed to add header/footer: ${err.message}` : 'Failed to process PDF.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name}` : 'Upload PDF to add header & footer'} hint="Supports tokens: {page}, {total}, {date}" onFiles={(fs) => { setFile(fs[0]); setError(''); }} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
        <input placeholder="Header Left" value={hLeft} onChange={(e) => setHLeft(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <input placeholder="Header Center" value={hCenter} onChange={(e) => setHCenter(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <input placeholder="Header Right" value={hRight} onChange={(e) => setHRight(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <input placeholder="Footer Left" value={fLeft} onChange={(e) => setFLeft(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <input placeholder="Footer Center" value={fCenter} onChange={(e) => setFCenter(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <input placeholder="Footer Right" value={fRight} onChange={(e) => setFRight(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <input placeholder="Page Range (all if empty, e.g. 1-4)" value={pageRange} onChange={(e) => setPageRange(e.target.value)} className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
        <label className="inline-flex items-center gap-2">Size ({fontSize}pt) <input type="range" min={7} max={18} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} /></label>
        <label className="inline-flex items-center gap-2">Opacity ({Math.round(opacity * 100)}%) <input type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} /></label>
        <label className="inline-flex items-center gap-2">Color <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-7 rounded cursor-pointer" /></label>
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={divider} onChange={(e) => setDivider(e.target.checked)} /> Thin divider line</label>
      </div>
      {error && <p className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" disabled={!file} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"><Download className="w-4 h-4" /> Save PDF</button></div>
    </div>
  );
}
