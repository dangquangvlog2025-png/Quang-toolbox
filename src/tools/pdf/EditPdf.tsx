import { useState, type ChangeEvent } from 'react';
import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import {
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  ImagePlus,
  Loader2,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  Type,
} from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadBlob } from '../../utils/browser';
import { loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';

interface PageState {
  origIndex: number; // 0-based in source PDF
  previewUrl: string;
  rotation: number; // 0, 90, 180, 270
}

interface Annotation {
  id: string;
  pageOrigIndex: number;
  kind: 'text' | 'rect' | 'circle' | 'image';
  xPct: number; // 0-1
  yPct: number; // 0-1
  wPct: number;
  hPct: number;
  text?: string;
  color: string;
  imgDataUrl?: string;
}

function hexToPdfRgb(hex: string) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return rgb(Number.isFinite(r) ? r : 0, Number.isFinite(g) ? g : 0, Number.isFinite(b) ? b : 0);
}

export default function EditPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageState[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [addPageNumbers, setAddPageNumbers] = useState(false);
  const [textDraft, setTextDraft] = useState('Added note');
  const [color, setColor] = useState('#1d4ed8');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    if (!f || (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf'))) {
      setError('Please upload a valid PDF file.');
      return;
    }
    if (f.size > 30 * 1024 * 1024) {
      setError('File exceeds 30 MB limit.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const buf = await f.arrayBuffer();
      const doc = await loadPdfDocument(buf);
      const list: PageState[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const canvas = await renderPdfPageToCanvas(doc, i, 1.1);
        list.push({ origIndex: i - 1, previewUrl: canvas.toDataURL('image/png'), rotation: 0 });
      }
      await doc.cleanup();
      setFile(f);
      setPages(list);
      setActiveIdx(0);
      setAnnotations([]);
    } catch {
      setError('Could not read or render this PDF.');
    } finally {
      setBusy(false);
    }
  };

  const currentPage = pages[activeIdx];
  const currentAnnotations = currentPage
    ? annotations.filter((a) => a.pageOrigIndex === currentPage.origIndex)
    : [];

  const addText = () => {
    if (!currentPage || !textDraft.trim()) return;
    setAnnotations((prev) => [
      ...prev,
      {
        id: String(Date.now() + Math.random()),
        pageOrigIndex: currentPage.origIndex,
        kind: 'text',
        xPct: 0.12,
        yPct: 0.15,
        wPct: 0.35,
        hPct: 0.06,
        text: textDraft.trim(),
        color,
      },
    ]);
  };

  const addShape = (kind: 'rect' | 'circle') => {
    if (!currentPage) return;
    setAnnotations((prev) => [
      ...prev,
      {
        id: String(Date.now() + Math.random()),
        pageOrigIndex: currentPage.origIndex,
        kind,
        xPct: 0.25,
        yPct: 0.3,
        wPct: 0.25,
        hPct: 0.14,
        color,
      },
    ]);
  };

  const addImage = (e: ChangeEvent<HTMLInputElement>) => {
    const imgFile = e.target.files?.[0];
    if (!imgFile || !currentPage) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAnnotations((prev) => [
        ...prev,
        {
          id: String(Date.now() + Math.random()),
          pageOrigIndex: currentPage.origIndex,
          kind: 'image',
          xPct: 0.3,
          yPct: 0.45,
          wPct: 0.26,
          hPct: 0.18,
          color,
          imgDataUrl: String(reader.result),
        },
      ]);
    };
    reader.readAsDataURL(imgFile);
    e.target.value = '';
  };

  const rotateCurrent = () => {
    setPages((prev) =>
      prev.map((p, i) => (i === activeIdx ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const deleteCurrent = () => {
    if (pages.length <= 1) return;
    const next = pages.filter((_, i) => i !== activeIdx);
    setPages(next);
    setActiveIdx(Math.max(0, Math.min(activeIdx, next.length - 1)));
  };

  const updateAnn = (id: string, patch: Partial<Annotation>) => {
    setAnnotations((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const exportPdf = async () => {
    if (!file || pages.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const srcDoc = await PDFDocument.load(await file.arrayBuffer());
      const outDoc = await PDFDocument.create();
      const font = await outDoc.embedFont(StandardFonts.Helvetica);

      for (let outIdx = 0; outIdx < pages.length; outIdx++) {
        const pState = pages[outIdx];
        const [copiedPage] = await outDoc.copyPages(srcDoc, [pState.origIndex]);
        if (pState.rotation !== 0) {
          const existing = copiedPage.getRotation().angle;
          copiedPage.setRotation(degrees((existing + pState.rotation) % 360));
        }
        outDoc.addPage(copiedPage);
        const { width, height } = copiedPage.getSize();

        const anns = annotations.filter((a) => a.pageOrigIndex === pState.origIndex);
        for (const a of anns) {
          const x = a.xPct * width;
          const yTop = a.yPct * height;
          const w = a.wPct * width;
          const h = a.hPct * height;
          const c = hexToPdfRgb(a.color);
          if (a.kind === 'text' && a.text) {
            copiedPage.drawText(a.text, { x, y: height - yTop - 16, size: 16, font, color: c });
          } else if (a.kind === 'rect') {
            copiedPage.drawRectangle({ x, y: height - yTop - h, width: w, height: h, borderColor: c, borderWidth: 2 });
          } else if (a.kind === 'circle') {
            copiedPage.drawEllipse({ x: x + w / 2, y: height - yTop - h / 2, xScale: w / 2, yScale: h / 2, borderColor: c, borderWidth: 2 });
          } else if (a.kind === 'image' && a.imgDataUrl) {
            const bytes = await fetch(a.imgDataUrl).then((r) => r.arrayBuffer());
            const embedded = a.imgDataUrl.includes('image/png')
              ? await outDoc.embedPng(bytes)
              : await outDoc.embedJpg(bytes);
            copiedPage.drawImage(embedded, { x, y: height - yTop - h, width: w, height: h });
          }
        }

        if (addPageNumbers) {
          copiedPage.drawText(`Page ${outIdx + 1} / ${pages.length}`, {
            x: width / 2 - 28,
            y: 18,
            size: 10,
            font,
            color: rgb(0.35, 0.38, 0.44),
          });
        }
      }

      const outBytes = await outDoc.save();
      downloadBlob(`${file.name.replace(/\.pdf$/i, '')}-edited.pdf`, new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
    } catch {
      setError('Failed to export edited PDF. Ensure added images are PNG or JPG.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!file ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          label="Drop a PDF here to edit pages"
          hint="Maximum 30 MB · Add text, shapes, images, page numbers, rotate & delete"
          onFiles={handleFiles}
          disabled={busy}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <input
              type="text"
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              placeholder="Text to insert"
              aria-label="Text annotation"
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm w-40"
            />
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Annotation color"
              className="w-9 h-8 rounded cursor-pointer"
            />
            <button type="button" onClick={addText} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
              <Type className="w-3.5 h-3.5" /> Text
            </button>
            <button type="button" onClick={() => addShape('rect')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
              <Square className="w-3.5 h-3.5" /> Box
            </button>
            <button type="button" onClick={() => addShape('circle')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
              <Circle className="w-3.5 h-3.5" /> Circle
            </button>
            <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
              <ImagePlus className="w-3.5 h-3.5" /> Image
              <input type="file" accept="image/png,image/jpeg" onChange={addImage} className="hidden" />
            </label>
            <button type="button" onClick={rotateCurrent} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700">
              <RotateCw className="w-3.5 h-3.5" /> Rotate
            </button>
            <button type="button" onClick={deleteCurrent} disabled={pages.length <= 1} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-rose-600 disabled:opacity-40 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" /> Delete Page
            </button>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 ml-1 cursor-pointer">
              <input type="checkbox" checked={addPageNumbers} onChange={(e) => setAddPageNumbers(e.target.checked)} className="w-3.5 h-3.5 accent-slate-900 dark:accent-blue-500" />
              Page numbers
            </label>

            <div className="flex items-center gap-2 ml-auto">
              <button type="button" onClick={() => { setFile(null); setPages([]); setAnnotations([]); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
              <button type="button" onClick={exportPdf} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Export PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <button type="button" onClick={() => setActiveIdx((i) => Math.max(0, i - 1))} disabled={activeIdx === 0} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="font-mono tabular-nums">
                  Page {activeIdx + 1} of {pages.length} {currentPage?.rotation ? `(${currentPage.rotation}°)` : ''}
                </span>
                <button type="button" onClick={() => setActiveIdx((i) => Math.min(pages.length - 1, i + 1))} disabled={activeIdx >= pages.length - 1} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {currentPage && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-auto">
                  <div className="relative inline-block bg-white shadow">
                    <img
                      src={currentPage.previewUrl}
                      alt={`Page ${activeIdx + 1}`}
                      className="block max-w-full max-h-[560px] h-auto transition-transform"
                      style={{ transform: `rotate(${currentPage.rotation}deg)` }}
                    />
                    {currentAnnotations.map((a) => (
                      <div
                        key={a.id}
                        className="absolute pointer-events-none"
                        style={{
                          left: `${a.xPct * 100}%`,
                          top: `${a.yPct * 100}%`,
                          width: a.kind === 'text' ? 'auto' : `${a.wPct * 100}%`,
                          height: a.kind === 'text' ? 'auto' : `${a.hPct * 100}%`,
                          border: a.kind === 'rect' || a.kind === 'circle' ? `2px solid ${a.color}` : 'none',
                          borderRadius: a.kind === 'circle' ? '9999px' : '0',
                          color: a.color,
                        }}
                      >
                        {a.kind === 'text' && <span className="font-semibold text-sm sm:text-base whitespace-nowrap">{a.text}</span>}
                        {a.kind === 'image' && a.imgDataUrl && <img src={a.imgDataUrl} alt="Overlay" className="w-full h-full object-contain" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Page Overlays ({currentAnnotations.length})
              </h3>
              {currentAnnotations.length === 0 ? (
                <p className="text-xs text-slate-500">Add text, boxes, circles, or images using the toolbar above.</p>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto">
                  {currentAnnotations.map((a) => (
                    <div key={a.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-medium">
                        <span className="capitalize">{a.kind}: {a.text || ''}</span>
                        <button type="button" onClick={() => setAnnotations((prev) => prev.filter((x) => x.id !== a.id))} className="text-rose-600 cursor-pointer">
                          Remove
                        </button>
                      </div>
                      <label className="block">
                        X Position ({Math.round(a.xPct * 100)}%)
                        <input type="range" min={0} max={90} value={Math.round(a.xPct * 100)} onChange={(e) => updateAnn(a.id, { xPct: Number(e.target.value) / 100 })} className="w-full accent-slate-900 dark:accent-blue-500" />
                      </label>
                      <label className="block">
                        Y Position ({Math.round(a.yPct * 100)}%)
                        <input type="range" min={0} max={90} value={Math.round(a.yPct * 100)} onChange={(e) => updateAnn(a.id, { yPct: Number(e.target.value) / 100 })} className="w-full accent-slate-900 dark:accent-blue-500" />
                      </label>
                      {a.kind !== 'text' && (
                        <label className="block">
                          Width ({Math.round(a.wPct * 100)}%)
                          <input type="range" min={5} max={80} value={Math.round(a.wPct * 100)} onChange={(e) => updateAnn(a.id, { wPct: Number(e.target.value) / 100 })} className="w-full accent-slate-900 dark:accent-blue-500" />
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {busy && pages.length === 0 && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Rendering PDF preview...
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
