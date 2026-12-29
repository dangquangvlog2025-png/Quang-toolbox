import { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import { Download, FileText, Loader2, RotateCcw } from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { downloadBlob } from '../../utils/browser';
import { formatBytes, loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';

type Level = 'low' | 'medium' | 'high';
const MAX_BYTES = 30 * 1024 * 1024;

export default function CompressPdf() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [level, setLevel] = useState<Level>('medium');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ blob: Blob; size: number; note: string } | null>(null);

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
    setResult(null);
    try {
      const doc = await PDFDocument.load(await f.arrayBuffer());
      setFile(f);
      setPageCount(doc.getPageCount());
    } catch {
      setError('Could not read this PDF. It may be password-protected or corrupted.');
    }
  };

  const compress = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setResult(null);

    try {
      const buf = await file.arrayBuffer();
      if (level === 'low') {
        setProgress('Optimizing PDF object streams...');
        const doc = await PDFDocument.load(buf, { ignoreEncryption: false });
        const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        setResult({
          blob,
          size: blob.size,
          note: 'Preserves full vector text and embedded fonts using PDF object stream compression.',
        });
      } else {
        const scale = level === 'medium' ? 1.25 : 0.95;
        const quality = level === 'medium' ? 0.68 : 0.45;
        const pdfDoc = await loadPdfDocument(buf);
        const total = pdfDoc.numPages;

        let outPdf: jsPDF | null = null;
        for (let i = 1; i <= total; i++) {
          setProgress(`Optimizing page ${i} of ${total}...`);
          const canvas = await renderPdfPageToCanvas(pdfDoc, i, scale);
          const jpgData = canvas.toDataURL('image/jpeg', quality);
          const ptW = (canvas.width / scale) * 0.75;
          const ptH = (canvas.height / scale) * 0.75;
          const orient = ptW > ptH ? 'landscape' : 'portrait';
          if (!outPdf) {
            outPdf = new jsPDF({ orientation: orient, unit: 'pt', format: [ptW, ptH], compress: true });
          } else {
            outPdf.addPage([ptW, ptH], orient);
          }
          outPdf.addImage(jpgData, 'JPEG', 0, 0, ptW, ptH, undefined, 'FAST');
          canvas.width = 0;
          canvas.height = 0;
        }
        await pdfDoc.cleanup();
        if (!outPdf) throw new Error('PDF contains no pages.');
        const blob = outPdf.output('blob');
        setResult({
          blob,
          size: blob.size,
          note: 'Rasterized page compression shrinks scanned/image-heavy PDFs significantly. Text becomes non-selectable at Medium/High.',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Compression failed.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const ratio =
    file && result ? (((file.size - result.size) / file.size) * 100).toFixed(1) : null;

  return (
    <div className="space-y-6">
      {!file ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          label="Drop a PDF here to compress"
          hint="Maximum 30 MB · Local browser optimization"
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
                  {pageCount} pages · Original: {formatBytes(file.size)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setFile(null); setResult(null); setError(''); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Change File
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {([
              { id: 'low', title: 'Low', desc: 'Lossless object-stream cleanup. Keeps selectable text.' },
              { id: 'medium', title: 'Medium', desc: 'Balanced JPEG re-encoding (good for scans & photos).' },
              { id: 'high', title: 'High', desc: 'Smallest file size with stronger image compression.' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLevel(opt.id)}
                className={`text-left p-4 rounded-xl border cursor-pointer transition-colors ${
                  level === opt.id
                    ? 'border-slate-900 dark:border-blue-500 bg-slate-900/5 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="font-semibold text-sm text-slate-900 dark:text-white">{opt.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</div>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={compress}
            disabled={busy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {busy ? progress || 'Compressing...' : 'Compress PDF'}
          </button>

          {result && (
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans text-slate-500">Original Size</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">{formatBytes(file.size)}</div>
                </div>
                <div>
                  <div className="text-xs font-sans text-slate-500">Compressed Size</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">{formatBytes(result.size)}</div>
                </div>
                <div>
                  <div className="text-xs font-sans text-slate-500">Size Change</div>
                  <div className={`text-xl font-bold ${Number(ratio) >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {Number(ratio) >= 0 ? `−${ratio}%` : `+${Math.abs(Number(ratio))}%`}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {result.note}
                {Number(ratio) < 0 && ' Tip: this PDF is already tightly compressed—try Low mode or keep the original.'}
              </p>
              <button
                type="button"
                onClick={() => downloadBlob(`${file.name.replace(/\.pdf$/i, '')}-compressed.pdf`, result.blob)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-600 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download Compressed PDF
              </button>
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
