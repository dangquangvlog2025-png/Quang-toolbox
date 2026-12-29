import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { Download, FileText, Loader2, RotateCcw } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadBlob } from '../../utils/browser';
import { formatBytes } from '../../utils/pdfjs';

type SplitMode = 'range' | 'every' | 'groups';
const MAX_BYTES = 30 * 1024 * 1024;

function parseRange(spec: string, total: number): number[] {
  const set = new Set<number>();
  for (const raw of spec.split(',')) {
    const part = raw.trim();
    if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n >= 1 && n <= total) set.add(n - 1);
    } else if (/^\d+\s*-\s*\d+$/.test(part)) {
      const [a, b] = part.split('-').map((x) => Number(x.trim()));
      const start = Math.max(1, Math.min(a, b));
      const end = Math.min(total, Math.max(a, b));
      for (let i = start; i <= end; i++) set.add(i - 1);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export default function SplitPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<SplitMode>('range');
  const [rangeText, setRangeText] = useState('1-2');
  const [groupsText, setGroupsText] = useState('1-2\n3-4');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a valid PDF file.');
      return;
    }
    if (f.size > MAX_BYTES) {
      setError('File exceeds the 30 MB limit.');
      return;
    }
    setError('');
    setDoneMsg('');
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer());
      const count = doc.getPageCount();
      setFile(f);
      setPageCount(count);
      setRangeText(count > 1 ? `1-${Math.min(2, count)}` : '1');
      setGroupsText(count >= 4 ? `1-2\n3-${count}` : count >= 2 ? `1\n2-${count}` : '1');
    } catch {
      setError('Could not read this PDF. It may be encrypted or corrupted.');
    }
  };

  const runSplit = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setDoneMsg('');
    setProgress('Loading PDF...');
    try {
      const src = await PDFDocument.load(await file.arrayBuffer());
      const base = file.name.replace(/\.pdf$/i, '');

      if (mode === 'range') {
        const indices = parseRange(rangeText, pageCount);
        if (indices.length === 0) {
          throw new Error(`Enter valid page numbers between 1 and ${pageCount}.`);
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, indices);
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        downloadBlob(`${base}-extracted.pdf`, new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
        setDoneMsg(`Extracted ${indices.length} page(s) into "${base}-extracted.pdf".`);
      } else if (mode === 'every') {
        const zip = new JSZip();
        for (let i = 0; i < pageCount; i++) {
          setProgress(`Splitting page ${i + 1} of ${pageCount}...`);
          const single = await PDFDocument.create();
          const [p] = await single.copyPages(src, [i]);
          single.addPage(p);
          const bytes = await single.save();
          zip.file(`${base}-page-${String(i + 1).padStart(3, '0')}.pdf`, bytes);
        }
        setProgress('Packaging ZIP archive...');
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(`${base}-pages.zip`, blob);
        setDoneMsg(`Split all ${pageCount} pages into "${base}-pages.zip".`);
      } else {
        const lines = groupsText.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        if (lines.length === 0) throw new Error('Enter at least one page group per line.');
        const zip = new JSZip();
        let built = 0;
        for (let g = 0; g < lines.length; g++) {
          const indices = parseRange(lines[g], pageCount);
          if (indices.length === 0) continue;
          setProgress(`Creating group ${g + 1} of ${lines.length}...`);
          const out = await PDFDocument.create();
          const copied = await out.copyPages(src, indices);
          copied.forEach((p) => out.addPage(p));
          const bytes = await out.save();
          zip.file(`${base}-group-${g + 1}.pdf`, bytes);
          built++;
        }
        if (built === 0) throw new Error(`No valid page ranges found (1–${pageCount}).`);
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(`${base}-groups.zip`, blob);
        setDoneMsg(`Created ${built} PDF group(s) inside "${base}-groups.zip".`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to split PDF.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <div className="space-y-6">
      {!file ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          label="Drop a PDF here or click to upload"
          hint="Maximum 30 MB · Split privately in your browser"
          onFiles={handleFiles}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="w-5 h-5 text-rose-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{file.name}</div>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {pageCount} pages · {formatBytes(file.size)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setFile(null); setPageCount(0); setDoneMsg(''); setError(''); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Change File
            </button>
          </div>

          <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {([
              { id: 'range', label: 'Extract Range' },
              { id: 'every', label: 'Every Page to ZIP' },
              { id: 'groups', label: 'Multiple Groups' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  mode === tab.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {mode === 'range' && (
            <div className="max-w-md space-y-1.5">
              <label htmlFor="sp-range" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Pages to extract (1–{pageCount}, e.g. 1, 3-5)
              </label>
              <input
                id="sp-range"
                type="text"
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
              />
            </div>
          )}

          {mode === 'every' && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Each of the <strong>{pageCount}</strong> pages will be exported as its own single-page PDF bundled into a single ZIP file.
            </p>
          )}

          {mode === 'groups' && (
            <div className="max-w-md space-y-1.5">
              <label htmlFor="sp-groups" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                One group per line (e.g. 1-2, then 3-4)
              </label>
              <textarea
                id="sp-groups"
                rows={4}
                value={groupsText}
                onChange={(e) => setGroupsText(e.target.value)}
                className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
              />
            </div>
          )}

          <button
            type="button"
            onClick={runSplit}
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? progress || 'Splitting...' : 'Split & Download'}
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {doneMsg && (
        <div role="status" className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-300">
          {doneMsg}
        </div>
      )}
    </div>
  );
}
