import { useState, type ChangeEvent } from 'react';
import { PDFDocument } from 'pdf-lib';
import { Download, FileText, Loader2, Upload } from 'lucide-react';
import { downloadBlob } from '../../utils/browser';

const MAX_BYTES = 30 * 1024 * 1024;

function parsePageSelection(spec: string, totalPages: number): number[] {
  const indices: number[] = [];
  const parts = spec.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n >= 1 && n <= totalPages) indices.push(n - 1);
    } else if (/^\d+\s*-\s*\d+$/.test(part)) {
      const [a, b] = part.split('-').map((x) => Number(x.trim()));
      const start = Math.max(1, Math.min(a, b));
      const end = Math.min(totalPages, Math.max(a, b));
      for (let i = start; i <= end; i++) indices.push(i - 1);
    }
  }
  return Array.from(new Set(indices)).sort((a, b) => a - b);
}

export default function PdfDuplicator() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageSpec, setPageSpec] = useState('1');
  const [copies, setCopies] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file.');
      return;
    }
    if (f.size > MAX_BYTES) {
      setError('PDF exceeds the 30 MB browser limit.');
      return;
    }
    setError('');
    setSuccessMsg('');
    try {
      const buf = await f.arrayBuffer();
      const doc = await PDFDocument.load(buf);
      setFile(f);
      setPageCount(doc.getPageCount());
      setPageSpec(doc.getPageCount() > 1 ? `1-${doc.getPageCount()}` : '1');
    } catch {
      setError('Could not read this PDF file. It may be encrypted or corrupted.');
      setFile(null);
      setPageCount(0);
    }
  };

  const buildPdf = async () => {
    if (!file) return;
    const selected = parsePageSelection(pageSpec, pageCount);
    if (selected.length === 0) {
      setError(`Enter valid page numbers between 1 and ${pageCount} (e.g. 1, 2-3).`);
      return;
    }
    const safeCopies = Math.min(50, Math.max(1, Number(copies) || 1));
    setBusy(true);
    setError('');
    setSuccessMsg('');
    try {
      const srcBytes = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(srcBytes);
      const outDoc = await PDFDocument.create();

      for (let i = 0; i < safeCopies; i++) {
        const copied = await outDoc.copyPages(srcDoc, selected);
        copied.forEach((p) => outDoc.addPage(p));
      }

      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
      const baseName = file.name.replace(/\.pdf$/i, '');
      downloadBlob(`${baseName}-duplicated.pdf`, blob);
      setSuccessMsg(`Created PDF with ${outDoc.getPageCount()} pages (${selected.length} selected × ${safeCopies} copies).`);
    } catch {
      setError('Failed to generate duplicated PDF. Please try another file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
        <Upload className="w-4 h-4" />
        Choose PDF File
        <input type="file" accept="application/pdf,.pdf" onChange={onFile} className="hidden" />
      </label>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {successMsg && (
        <div role="status" className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-300">
          {successMsg}
        </div>
      )}

      {!file ? (
        <div className="py-14 px-6 text-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Select a PDF to duplicate chosen pages multiple times locally in your browser.
          </p>
          <p className="text-xs text-slate-500 mt-1">Maximum file size: 30 MB · Zero server uploads.</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <FileText className="w-5 h-5 text-slate-500 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-medium text-sm text-slate-900 dark:text-white truncate">{file.name}</div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                {pageCount} {pageCount === 1 ? 'page' : 'pages'} · {(file.size / 1024).toFixed(1)} KB
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <div className="space-y-1.5">
              <label htmlFor="pdf-pages" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Pages to duplicate (e.g. 1, 3-5)
              </label>
              <input
                id="pdf-pages"
                type="text"
                value={pageSpec}
                onChange={(e) => setPageSpec(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pdf-copies" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Number of copies (1–50)
              </label>
              <input
                id="pdf-copies"
                type="number"
                min={1}
                max={50}
                value={copies}
                onChange={(e) => setCopies(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={buildPdf}
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Building PDF...' : 'Build & Download Duplicated PDF'}
          </button>
        </div>
      )}
    </div>
  );
}
