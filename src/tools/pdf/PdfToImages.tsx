import { useState } from 'react';
import JSZip from 'jszip';
import { Archive, Download, Loader2, RotateCcw } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadBlob, downloadDataUrl } from '../../utils/browser';
import { loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';

interface RenderedPage {
  pageNumber: number;
  dataUrl: string;
  blob: Blob;
}

export default function PdfToImages() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [format, setFormat] = useState<'png' | 'jpg'>('png');
  const [dpi, setDpi] = useState(150);
  const [pagesSpec, setPagesSpec] = useState('all');
  const [rendered, setRendered] = useState<RenderedPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    if (!f || (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf'))) {
      setError('Please upload a valid PDF file.');
      return;
    }
    if (f.size > 30 * 1024 * 1024) {
      setError('Maximum PDF size is 30 MB.');
      return;
    }
    setError('');
    setRendered([]);
    try {
      const doc = await loadPdfDocument(await f.arrayBuffer());
      setFile(f);
      setPageCount(doc.numPages);
      setPagesSpec(`1-${doc.numPages}`);
      await doc.cleanup();
    } catch {
      setError('Could not read PDF file.');
    }
  };

  const parsePages = (): number[] => {
    if (pagesSpec.trim().toLowerCase() === 'all') {
      return Array.from({ length: pageCount }, (_, i) => i + 1);
    }
    const set = new Set<number>();
    pagesSpec.split(',').forEach((raw) => {
      const p = raw.trim();
      if (/^\d+$/.test(p)) {
        const n = Number(p);
        if (n >= 1 && n <= pageCount) set.add(n);
      } else if (/^\d+\s*-\s*\d+$/.test(p)) {
        const [a, b] = p.split('-').map((x) => Number(x.trim()));
        for (let i = Math.max(1, Math.min(a, b)); i <= Math.min(pageCount, Math.max(a, b)); i++) set.add(i);
      }
    });
    return Array.from(set).sort((a, b) => a - b);
  };

  const renderAll = async () => {
    if (!file) return;
    const targets = parsePages();
    if (targets.length === 0) {
      setError(`Specify valid pages between 1 and ${pageCount}.`);
      return;
    }
    setBusy(true);
    setError('');
    setRendered([]);
    try {
      const pdfDoc = await loadPdfDocument(await file.arrayBuffer());
      const scale = dpi / 72;
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const out: RenderedPage[] = [];

      for (let i = 0; i < targets.length; i++) {
        const pn = targets[i];
        setProgress(`Rendering page ${pn} (${i + 1}/${targets.length})...`);
        const canvas = await renderPdfPageToCanvas(pdfDoc, pn, scale);
        const dataUrl = canvas.toDataURL(mime, 0.92);
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Blob failed'))), mime, 0.92)
        );
        out.push({ pageNumber: pn, dataUrl, blob });
        canvas.width = 0;
        canvas.height = 0;
      }
      await pdfDoc.cleanup();
      setRendered(out);
    } catch {
      setError('Failed to render PDF pages.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const downloadZip = async () => {
    if (!file || rendered.length === 0) return;
    const zip = new JSZip();
    const base = file.name.replace(/\.pdf$/i, '');
    rendered.forEach((p) => {
      zip.file(`${base}-page-${String(p.pageNumber).padStart(3, '0')}.${format}`, p.blob);
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(`${base}-images.zip`, blob);
  };

  return (
    <div className="space-y-6">
      {!file ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          label="Drop a PDF here to export images"
          hint="PNG or JPG · Custom DPI · Download individually or as ZIP"
          onFiles={handleFiles}
        />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div className="space-y-1">
              <label htmlFor="pti-fmt" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Image Format</label>
              <select id="pti-fmt" value={format} onChange={(e) => setFormat(e.target.value as 'png' | 'jpg')} className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
                <option value="png">PNG (Lossless)</option>
                <option value="jpg">JPG (Smaller)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="pti-dpi" className="block text-xs font-medium text-slate-600 dark:text-slate-400">DPI Resolution</label>
              <select id="pti-dpi" value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono">
                <option value={72}>72 DPI (Screen)</option>
                <option value={150}>150 DPI (Standard)</option>
                <option value={220}>220 DPI (Sharp)</option>
                <option value={300}>300 DPI (Print)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="pti-pages" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Pages (1–{pageCount})</label>
              <input id="pti-pages" value={pagesSpec} onChange={(e) => setPagesSpec(e.target.value)} placeholder="1-3, 5 or all" className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm" />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={renderAll} disabled={busy} className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-60 cursor-pointer">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {busy ? 'Rendering...' : 'Convert'}
              </button>
              <button type="button" onClick={() => { setFile(null); setRendered([]); }} aria-label="Reset" className="px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {progress && <p className="text-xs text-slate-500 font-mono">{progress}</p>}

          {rendered.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                  Rendered {rendered.length} image(s) at {dpi} DPI
                </span>
                <button type="button" onClick={downloadZip} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-600 cursor-pointer">
                  <Archive className="w-4 h-4" /> Download All (ZIP)
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {rendered.map((p) => (
                  <div key={p.pageNumber} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-950">
                    <div className="bg-slate-100 dark:bg-slate-900 p-2 flex items-center justify-center max-h-64 overflow-hidden">
                      <img src={p.dataUrl} alt={`Page ${p.pageNumber}`} className="max-h-60 w-auto object-contain" />
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-400">Page {p.pageNumber}</span>
                      <button
                        type="button"
                        onClick={() => downloadDataUrl(`${file.name.replace(/\.pdf$/i, '')}-page-${p.pageNumber}.${format}`, p.dataUrl)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> {format.toUpperCase()}
                      </button>
                    </div>
                  </div>
                ))}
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
