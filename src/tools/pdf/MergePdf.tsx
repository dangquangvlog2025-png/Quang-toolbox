import { useState, type ChangeEvent } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowDown, ArrowUp, Download, GripVertical, Loader2, Trash2, Upload } from 'lucide-react';
import { downloadBlob } from '../../utils/browser';

interface PdfItem {
  id: string;
  file: File;
  pages: number;
}

const MAX_FILE_BYTES = 30 * 1024 * 1024;

export default function MergePdf() {
  const [items, setItems] = useState<PdfItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const addFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;
    setError('');
    setSuccess('');

    const loaded: PdfItem[] = [];
    for (const f of fileList) {
      if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
        setError(`Skipped "${f.name}" — only PDF files are supported.`);
        continue;
      }
      if (f.size > MAX_FILE_BYTES) {
        setError(`Skipped "${f.name}" — exceeds 30 MB limit.`);
        continue;
      }
      try {
        const doc = await PDFDocument.load(await f.arrayBuffer());
        loaded.push({ id: `${f.name}-${Date.now()}-${Math.random()}`, file: f, pages: doc.getPageCount() });
      } catch {
        setError(`Could not read "${f.name}" — file may be encrypted or invalid.`);
      }
    }
    setItems((prev) => [...prev, ...loaded]);
    e.target.value = '';
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const mergeAll = async () => {
    if (items.length < 2) {
      setError('Add at least two PDF files to merge.');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const merged = await PDFDocument.create();
      for (const item of items) {
        const doc = await PDFDocument.load(await item.file.arrayBuffer());
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        pages.forEach((p) => merged.addPage(p));
      }
      const bytes = await merged.save();
      downloadBlob(
        'merged-document.pdf',
        new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      );
      setSuccess(`Successfully merged ${items.length} files (${merged.getPageCount()} total pages).`);
    } catch {
      setError('Failed to merge PDFs. Please check that none of the files are password-protected.');
    } finally {
      setBusy(false);
    }
  };

  const totalPages = items.reduce((sum, it) => sum + it.pages, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <Upload className="w-4 h-4" />
          Add PDF Files
          <input type="file" accept="application/pdf,.pdf" multiple onChange={addFiles} className="hidden" />
        </label>

        <button
          type="button"
          onClick={mergeAll}
          disabled={items.length < 2 || busy}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {busy ? 'Merging...' : `Merge ${items.length} PDFs (${totalPages} pages)`}
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-300">
          {success}
        </div>
      )}

      {items.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Select two or more PDF files to reorder via drag-and-drop and merge into a single PDF.
          </p>
          <p className="text-xs text-slate-500 mt-1">Processed entirely in your browser · Max 30 MB per file.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {items.map((item, idx) => (
            <li
              key={item.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) move(dragIdx, idx);
                setDragIdx(null);
              }}
              className={`flex items-center gap-3 px-4 py-3 bg-white dark:bg-slate-950 transition-colors ${
                dragIdx === idx ? 'opacity-50' : ''
              }`}
            >
              <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
              <span className="font-mono text-xs text-slate-400 w-5 tabular-nums">{idx + 1}.</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{item.file.name}</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {item.pages} {item.pages === 1 ? 'page' : 'pages'} · {(item.file.size / 1024).toFixed(1)} KB
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => move(idx, idx - 1)}
                  disabled={idx === 0}
                  aria-label="Move up"
                  className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, idx + 1)}
                  disabled={idx === items.length - 1}
                  aria-label="Move down"
                  className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                  aria-label="Remove file"
                  className="p-1.5 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
