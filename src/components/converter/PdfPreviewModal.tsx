import { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Download, Loader2 } from 'lucide-react';
import { loadPdfDocument, renderPdfPageToCanvas, formatBytes } from '../../utils/pdfjs';
import { downloadBlob } from '../../utils/browser';
import type { PdfOutputResult } from '../../utils/converters/pdfRenderer';

interface PdfPreviewModalProps {
  result: PdfOutputResult | null;
  onClose: () => void;
}

export function PdfPreviewModal({ result, onClose }: PdfPreviewModalProps) {
  const [pageNum, setPageNum] = useState(1);
  const [pageImg, setPageImg] = useState('');
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!result) return;
    setPageNum(1);
    setTotalPages(result.pageCount);
  }, [result]);

  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    setLoading(true);
    setError('');

    (async () => {
      try {
        const data = await result.blob.arrayBuffer();
        const doc = await loadPdfDocument(data);
        if (cancelled) {
          await doc.cleanup();
          return;
        }
        setTotalPages(doc.numPages);
        const safePage = Math.max(1, Math.min(doc.numPages, pageNum));
        const canvas = await renderPdfPageToCanvas(doc, safePage, 1.35);
        await doc.cleanup();
        if (!cancelled) {
          setPageImg(canvas.toDataURL('image/png'));
        }
        canvas.width = 0;
        canvas.height = 0;
      } catch {
        if (!cancelled) setError('Could not render PDF preview.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [result, pageNum]);

  if (!result) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${result.filename}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {result.filename}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {totalPages || result.pageCount} {(totalPages || result.pageCount) === 1 ? 'page' : 'pages'} · {formatBytes(result.sizeBytes)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadBlob(result.filename, result.blob)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-6 flex items-center justify-center min-h-[360px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-xs">Rendering page {pageNum}...</span>
            </div>
          ) : error ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
          ) : pageImg ? (
            <img
              src={pageImg}
              alt={`${result.filename} page ${pageNum}`}
              className="max-w-full h-auto rounded shadow-md bg-white border border-slate-200 dark:border-slate-700"
            />
          ) : null}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-4 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <button
              type="button"
              disabled={pageNum <= 1 || loading}
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
              Page {pageNum} of {totalPages}
            </span>
            <button
              type="button"
              disabled={pageNum >= totalPages || loading}
              onClick={() => setPageNum((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
