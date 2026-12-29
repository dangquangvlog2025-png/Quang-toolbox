import { useState, useEffect, type ReactNode } from 'react';
import { PDFDocument, PDFName, PDFArray, PDFNumber } from 'pdf-lib';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Download,
  CheckCircle2,
  AlertTriangle,
  Search,
  Loader2,
  Trash2,
  PanelLeft,
} from 'lucide-react';
import { FileDropzone } from '../../components/ui/FileDropzone';
import { loadPdfDocument, renderPdfPageToCanvas, extractPdfPageText, formatBytes } from '../../utils/pdfjs';
import { downloadBlob } from '../../utils/browser';
import { sanitizeOutputFilename } from '../../utils/converters/pdfRenderer';

function highlightMatches(text: string, query: string, caseSensitive: boolean): ReactNode {
  if (!query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flags = caseSensitive ? 'g' : 'gi';
  const regex = new RegExp(`(${escaped})`, flags);
  const parts = text.split(regex);
  return parts.map((part, i) => {
    const match = caseSensitive ? part === query : part.toLowerCase() === query.toLowerCase();
    return match ? (
      <mark key={i} className="bg-amber-200 dark:bg-amber-700/70 text-slate-900 dark:text-white px-0.5 rounded">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    );
  });
}

function countOccurrences(haystack: string, needle: string, caseSensitive: boolean): number {
  if (!needle) return 0;
  const h = caseSensitive ? haystack : haystack.toLowerCase();
  const n = caseSensitive ? needle : needle.toLowerCase();
  let count = 0;
  let idx = 0;
  while ((idx = h.indexOf(n, idx)) !== -1) {
    count++;
    idx += n.length;
  }
  return count;
}

export function ViewAsPdfTool() {
  const [fileName, setFileName] = useState('');
  const [pages, setPages] = useState<string[]>([]);
  const [texts, setTexts] = useState<string[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [darkRead, setDarkRead] = useState(false);
  const [showThumbs, setShowThumbs] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const imgs: string[] = [];
      const txts: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        imgs.push((await renderPdfPageToCanvas(doc, i, 1.5)).toDataURL('image/png'));
        txts.push(await extractPdfPageText(doc, i));
      }
      await doc.cleanup();
      setFileName(f.name);
      setPages(imgs);
      setTexts(txts);
      setPageIdx(0);
      setSearchQuery('');
    } catch (err) {
      setError(err instanceof Error ? `Could not open PDF: ${err.message}` : 'Invalid or encrypted PDF.');
    } finally {
      setBusy(false);
    }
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

  const q = searchQuery.trim();
  const searchHits = q
    ? texts
        .map((txt, idx) => ({
          idx,
          count: countOccurrences(txt, q, false),
          pos: txt.toLowerCase().indexOf(q.toLowerCase()),
        }))
        .filter((h) => h.count > 0)
    : [];
  const totalMatches = searchHits.reduce((s, h) => s + h.count, 0);

  return (
    <div className="space-y-4">
      {pages.length === 0 ? (
        <div className="space-y-3">
          <FileDropzone
            accept=".pdf,application/pdf"
            label="Open PDF in interactive viewer"
            hint="Multi-page viewer with thumbnails, zoom, keyboard navigation, night mode, and text search"
            onFiles={load}
            disabled={busy}
          />
          {busy && (
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Rendering PDF pages...
            </div>
          )}
          {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowThumbs((s) => !s)}
                title="Toggle thumbnails"
                className="p-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={pageIdx <= 0}
                onClick={() => setPageIdx((p) => p - 1)}
                className="p-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="number"
                min={1}
                max={pages.length}
                value={pageIdx + 1}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(pages.length, Number(e.target.value) || 1));
                  setPageIdx(n - 1);
                }}
                className="w-12 px-1.5 py-1 text-center rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
              />
              <span className="tabular-nums font-medium text-slate-600 dark:text-slate-300">/ {pages.length}</span>
              <button
                type="button"
                disabled={pageIdx >= pages.length - 1}
                onClick={() => setPageIdx((p) => p + 1)}
                className="p-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search in PDF..."
                className="w-36 sm:w-44 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              {q && (
                <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                  {totalMatches} hit(s)
                  {searchHits.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = searchHits.find((h) => h.idx > pageIdx) || searchHits[0];
                        setPageIdx(next.idx);
                      }}
                      className="ml-1.5 text-blue-600 dark:text-blue-400 font-semibold underline cursor-pointer"
                    >
                      Next
                    </button>
                  )}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setZoom((z) => Math.max(50, z - 15))} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="tabular-nums w-11 text-center">{zoom}%</span>
              <button type="button" onClick={() => setZoom((z) => Math.min(200, z + 15))} className="p-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
                <ZoomIn className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setDarkRead((d) => !d)} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
                {darkRead ? 'Normal' : 'Night'}
              </button>
              <button type="button" onClick={() => { setPages([]); setTexts([]); setFileName(''); }} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 cursor-pointer">
                Close
              </button>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 flex items-center justify-between px-1">
            <span className="truncate font-medium">{fileName}</span>
            <span>Use ← / → keys to navigate pages</span>
          </div>

          <div className={`grid grid-cols-1 ${showThumbs ? 'lg:grid-cols-[120px_1fr]' : ''} gap-3`}>
            {showThumbs && (
              <div className="flex lg:flex-col gap-2 overflow-auto max-h-[600px] p-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {pages.map((src, i) => {
                  const hasHit = searchHits.some((h) => h.idx === i);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPageIdx(i)}
                      className={`shrink-0 rounded-lg overflow-hidden border-2 relative cursor-pointer ${
                        i === pageIdx ? 'border-blue-600' : hasHit ? 'border-amber-400' : 'border-transparent hover:border-slate-300'
                      }`}
                    >
                      <img src={src} alt={`Thumb ${i + 1}`} className="w-20 lg:w-full bg-white" />
                      <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/65 text-[9px] text-white tabular-nums">{i + 1}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="overflow-auto p-4 rounded-xl bg-slate-200/70 dark:bg-slate-950 flex justify-center items-start max-h-[600px]">
              <img
                src={pages[pageIdx]}
                alt={`Page ${pageIdx + 1}`}
                style={{ width: `${zoom}%`, filter: darkRead ? 'invert(0.92) hue-rotate(180deg)' : 'none' }}
                className="max-w-none shadow-md rounded bg-white"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

interface LoadedCompareDoc {
  name: string;
  pageCount: number;
  pages: string[];
  texts: string[];
}

export function ComparePdfsTool() {
  const [leftDoc, setLeftDoc] = useState<LoadedCompareDoc | null>(null);
  const [rightDoc, setRightDoc] = useState<LoadedCompareDoc | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [viewMode, setViewMode] = useState<'side' | 'visual' | 'text'>('side');
  const [diffUrl, setDiffUrl] = useState('');
  const [diffPct, setDiffPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadSide = async (side: 'left' | 'right', files: File[]) => {
    const f = files[0];
    if (!f) return;
    setBusy(true);
    setError('');
    setDiffUrl('');
    setDiffPct(null);
    try {
      const doc = await loadPdfDocument(await f.arrayBuffer());
      const pages: string[] = [];
      const texts: string[] = [];
      const limit = Math.min(doc.numPages, 25);
      for (let i = 1; i <= limit; i++) {
        const c = await renderPdfPageToCanvas(doc, i, 1.0);
        pages.push(c.toDataURL('image/png'));
        texts.push(await extractPdfPageText(doc, i));
      }
      await doc.cleanup();
      const loaded: LoadedCompareDoc = { name: f.name, pageCount: doc.numPages, pages, texts };
      if (side === 'left') setLeftDoc(loaded);
      else setRightDoc(loaded);
      setPageNum(1);
    } catch (err) {
      setError(err instanceof Error ? `Failed to read PDF: ${err.message}` : 'Invalid PDF file.');
    } finally {
      setBusy(false);
    }
  };

  const computeVisualDiff = async (targetPage = pageNum) => {
    const leftUrl = leftDoc?.pages[targetPage - 1];
    const rightUrl = rightDoc?.pages[targetPage - 1];
    if (!leftUrl || !rightUrl) {
      setDiffUrl('');
      setDiffPct(null);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const loadImg = (u: string) =>
        new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = rej;
          i.src = u;
        });
      const [a, b] = await Promise.all([loadImg(leftUrl), loadImg(rightUrl)]);
      const w = Math.max(a.width, b.width);
      const h = Math.max(a.height, b.height);
      const ca = document.createElement('canvas'); ca.width = w; ca.height = h;
      const cb = document.createElement('canvas'); cb.width = w; cb.height = h;
      const cd = document.createElement('canvas'); cd.width = w; cd.height = h;
      const ctxA = ca.getContext('2d')!; ctxA.fillStyle = '#fff'; ctxA.fillRect(0, 0, w, h); ctxA.drawImage(a, 0, 0);
      const ctxB = cb.getContext('2d')!; ctxB.fillStyle = '#fff'; ctxB.fillRect(0, 0, w, h); ctxB.drawImage(b, 0, 0);
      const da = ctxA.getImageData(0, 0, w, h).data;
      const db = ctxB.getImageData(0, 0, w, h).data;
      const out = cd.getContext('2d')!.createImageData(w, h);
      let changed = 0;
      for (let i = 0; i < da.length; i += 4) {
        const delta = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        if (delta > 30) {
          changed++;
          out.data[i] = 239; out.data[i + 1] = 68; out.data[i + 2] = 68; out.data[i + 3] = 255;
        } else {
          const lum = Math.round(0.3 * da[i] + 0.59 * da[i + 1] + 0.11 * da[i + 2]);
          out.data[i] = out.data[i + 1] = out.data[i + 2] = Math.min(255, lum + 55);
          out.data[i + 3] = 255;
        }
      }
      cd.getContext('2d')!.putImageData(out, 0, 0);
      setDiffUrl(cd.toDataURL('image/png'));
      setDiffPct((changed / (w * h)) * 100);
      setViewMode('visual');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not compute visual diff.');
    } finally {
      setBusy(false);
    }
  };

  const maxPages = Math.max(leftDoc?.pages.length || 0, rightDoc?.pages.length || 0);
  const leftLines = (leftDoc?.texts[pageNum - 1] || '').split(/\r?\n/);
  const rightLines = (rightDoc?.texts[pageNum - 1] || '').split(/\r?\n/);
  const maxLines = Math.max(leftLines.length, rightLines.length);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FileDropzone accept=".pdf,application/pdf" label={leftDoc ? `A: ${leftDoc.name} (${leftDoc.pageCount} pg)` : '1. Upload Original PDF (A)'} onFiles={(fs) => loadSide('left', fs)} disabled={busy} />
        <FileDropzone accept=".pdf,application/pdf" label={rightDoc ? `B: ${rightDoc.name} (${rightDoc.pageCount} pg)` : '2. Upload Modified PDF (B)'} onFiles={(fs) => loadSide('right', fs)} disabled={busy} />
      </div>

      {busy && <div className="flex items-center gap-2 text-xs text-slate-600"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Analyzing PDFs...</div>}
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      {leftDoc && rightDoc && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span>
                Pages: <strong>A = {leftDoc.pageCount}</strong> vs <strong>B = {rightDoc.pageCount}</strong>
                {leftDoc.pageCount !== rightDoc.pageCount && (
                  <span className="ml-1.5 text-amber-600 dark:text-amber-400 font-semibold">(Count mismatch)</span>
                )}
              </span>
              <div className="flex items-center gap-1.5">
                <button type="button" disabled={pageNum <= 1} onClick={() => { const p = pageNum - 1; setPageNum(p); if (viewMode === 'visual') void computeVisualDiff(p); }} className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"><ChevronLeft className="w-3.5 h-3.5" /></button>
                <span className="tabular-nums font-medium">Page {pageNum} / {maxPages}</span>
                <button type="button" disabled={pageNum >= maxPages} onClick={() => { const p = pageNum + 1; setPageNum(p); if (viewMode === 'visual') void computeVisualDiff(p); }} className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"><ChevronRight className="w-3.5 h-3.5" /></button>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setViewMode('side')} className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${viewMode === 'side' ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'border border-slate-300 dark:border-slate-700'}`}>Side-by-Side</button>
              <button type="button" onClick={() => void computeVisualDiff(pageNum)} className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${viewMode === 'visual' ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'border border-slate-300 dark:border-slate-700'}`}>Visual Diff</button>
              <button type="button" onClick={() => setViewMode('text')} className={`px-2.5 py-1.5 rounded-lg cursor-pointer ${viewMode === 'text' ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'border border-slate-300 dark:border-slate-700'}`}>Text Diff</button>
            </div>
          </div>

          {viewMode === 'side' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">Original (A) — Page {pageNum}</div>
                {leftDoc.pages[pageNum - 1] ? <img src={leftDoc.pages[pageNum - 1]} alt="Original page" className="w-full rounded bg-white shadow-sm" /> : <div className="h-48 flex items-center justify-center text-xs text-slate-400">No page {pageNum} in Document A</div>}
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">Modified (B) — Page {pageNum}</div>
                {rightDoc.pages[pageNum - 1] ? <img src={rightDoc.pages[pageNum - 1]} alt="Modified page" className="w-full rounded bg-white shadow-sm" /> : <div className="h-48 flex items-center justify-center text-xs text-slate-400">No page {pageNum} in Document B</div>}
              </div>
            </div>
          )}

          {viewMode === 'visual' && (
            diffUrl ? (
              <div className="space-y-2 text-center p-4 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Page {pageNum} Visual Difference: <span className="text-rose-600 dark:text-rose-400 tabular-nums">{diffPct?.toFixed(2)}%</span> pixels changed (highlighted in red)
                </div>
                <img src={diffUrl} alt="Visual diff" className="max-w-2xl w-full mx-auto rounded shadow border border-slate-200 bg-white" />
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 rounded-xl border border-slate-200 dark:border-slate-800">Page {pageNum} is only present in one document.</div>
            )
          )}

          {viewMode === 'text' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 text-xs font-mono">
              <div className="grid grid-cols-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-600 dark:text-slate-300">
                <div className="p-2.5 border-r border-slate-200 dark:border-slate-800">Original (A) — Page {pageNum}</div>
                <div className="p-2.5">Modified (B) — Page {pageNum}</div>
              </div>
              <div className="max-h-[420px] overflow-auto divide-y divide-slate-100 dark:divide-slate-800">
                {Array.from({ length: maxLines }).map((_, i) => {
                  const a = leftLines[i] ?? '';
                  const b = rightLines[i] ?? '';
                  const same = a === b;
                  return (
                    <div key={i} className="grid grid-cols-2">
                      <div className={`px-2.5 py-1 border-r border-slate-100 dark:border-slate-800 whitespace-pre-wrap break-words ${same ? 'text-slate-500' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'}`}>
                        {a || '\u00A0'}
                      </div>
                      <div className={`px-2.5 py-1 whitespace-pre-wrap break-words ${same ? 'text-slate-500' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'}`}>
                        {b || '\u00A0'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SearchInPdfsTool() {
  const [docs, setDocs] = useState<{ name: string; pages: string[] }[]>([]);
  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    setBusy(true);
    setError('');
    try {
      const added: { name: string; pages: string[] }[] = [];
      for (const f of files) {
        const doc = await loadPdfDocument(await f.arrayBuffer());
        const pgs: string[] = [];
        for (let i = 1; i <= doc.numPages; i++) pgs.push(await extractPdfPageText(doc, i));
        await doc.cleanup();
        added.push({ name: f.name, pages: pgs });
      }
      setDocs((prev) => [...prev, ...added]);
    } catch (err) {
      setError(err instanceof Error ? `Failed to read PDF: ${err.message}` : 'Could not parse uploaded PDF.');
    } finally {
      setBusy(false);
    }
  };

  const rawQ = query.trim();
  const qCompare = caseSensitive ? rawQ : rawQ.toLowerCase();
  const hits: { file: string; page: number; count: number; snippet: string }[] = [];
  if (rawQ) {
    for (const d of docs) {
      d.pages.forEach((txt, idx) => {
        const haystack = caseSensitive ? txt : txt.toLowerCase();
        const pos = haystack.indexOf(qCompare);
        if (pos >= 0) {
          const count = countOccurrences(txt, rawQ, caseSensitive);
          hits.push({
            file: d.name,
            page: idx + 1,
            count,
            snippet: txt.slice(Math.max(0, pos - 45), pos + rawQ.length + 75).replace(/\s+/g, ' '),
          });
        }
      });
    }
  }
  const totalOccurrences = hits.reduce((s, h) => s + h.count, 0);

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" multiple label="Upload one or more PDFs to search across" onFiles={load} disabled={busy} />
      {busy && <div className="flex items-center gap-2 text-xs text-slate-600"><Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Indexing PDF text...</div>}
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {docs.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search across ${docs.length} uploaded PDF(s)...`}
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
              <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} /> Match case
            </label>
            <button type="button" onClick={() => { setDocs([]); setQuery(''); }} className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-rose-600 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {docs.map((d, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-300">
                {d.name} ({d.pages.length}p)
              </span>
            ))}
          </div>
        </div>
      )}
      {rawQ && (
        <div className="text-xs text-slate-500 tabular-nums">
          Found <strong>{totalOccurrences}</strong> match(es) across <strong>{hits.length}</strong> page(s)
        </div>
      )}
      <div className="space-y-2">
        {hits.map((h, i) => (
          <div key={i} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-blue-700 dark:text-blue-400">{h.file} · Page {h.page}</span>
              <span className="text-[11px] text-slate-500 tabular-nums">{h.count} match(es)</span>
            </div>
            <div className="text-slate-600 dark:text-slate-300">…{highlightMatches(h.snippet, rawQ, caseSensitive)}…</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CheckPdfaTool() {
  const [checks, setChecks] = useState<{ label: string; ok: boolean; warn?: boolean; detail: string }[]>([]);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError('');
    try {
      const buf = await f.arrayBuffer();
      const raw = new TextDecoder('latin1').decode(new Uint8Array(buf));
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const versionMatch = raw.match(/%PDF-(\d\.\d)/);
      const baseFonts = [...new Set([...raw.matchAll(/\/BaseFont\s*\/([A-Za-z0-9+._-]+)/g)].map((m) => m[1]))];
      const hasEmbeddedFont = /\/FontFile[23]?\b/.test(raw);
      const hasXmp = raw.includes('<?xpacket') || raw.includes('xmpmeta');
      const hasPdfaMarker = raw.includes('pdfaid:part');
      const partMatch = raw.match(/pdfaid:part[>=":\s]*(\d)/);
      const confMatch = raw.match(/pdfaid:conformance[>=":\s]*([A-Z])/i);

      setChecks([
        { label: 'PDF Version Header', ok: Boolean(versionMatch), detail: versionMatch ? `PDF ${versionMatch[1]} · ${doc.getPageCount()} page(s)` : 'Header version not detected.' },
        { label: 'Not encrypted', ok: !doc.isEncrypted, detail: doc.isEncrypted ? 'PDF/A strictly forbids encryption.' : 'No encryption detected.' },
        { label: 'XMP metadata packet', ok: hasXmp, detail: hasXmp ? 'Found XMP metadata stream.' : 'Missing XMP metadata stream (recommended for PDF/A).' },
        { label: 'PDF/A conformance marker', ok: hasPdfaMarker, detail: hasPdfaMarker ? `Declared PDF/A-${partMatch?.[1] || '?'}${confMatch?.[1] || ''}.` : 'No pdfaid:part marker found.' },
        { label: 'Fonts & embedding', ok: baseFonts.length === 0 || hasEmbeddedFont, warn: baseFonts.length > 0 && !hasEmbeddedFont, detail: baseFonts.length > 0 ? `${baseFonts.length} font(s) referenced (${baseFonts.slice(0, 4).join(', ')}${baseFonts.length > 4 ? '…' : ''}) — ${hasEmbeddedFont ? 'embedded font streams detected' : 'no embedded font streams detected'}.` : 'No font references detected.' },
        { label: 'Document metadata', ok: Boolean(doc.getTitle()), warn: !doc.getTitle(), detail: `Title: ${doc.getTitle() || 'Empty'} · Author: ${doc.getAuthor() || 'Empty'} · Producer: ${doc.getProducer() || 'Empty'}` },
        { label: 'File size', ok: true, detail: formatBytes(f.size) },
      ]);
    } catch (err) {
      setError(err instanceof Error ? `Inspection failed: ${err.message}` : 'Invalid PDF file.');
      setChecks([]);
    }
  };

  const passCount = checks.filter((c) => c.ok).length;

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to run PDF/A & structure inspection" onFiles={load} />
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {checks.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs px-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Archival Readiness Summary</span>
            <span className={`font-semibold tabular-nums ${passCount === checks.length ? 'text-emerald-600' : 'text-amber-600'}`}>{passCount} / {checks.length} checks passed</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {checks.map((c) => (
              <div key={c.label} className="p-3.5 flex items-start gap-3 text-xs">
                {c.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
                <div><div className="font-semibold text-slate-800 dark:text-slate-100">{c.label}</div><div className="text-slate-500 dark:text-slate-400">{c.detail}</div></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface SignatureReport {
  found: boolean;
  count: number;
  subFilters: string[];
  hasByteRange: boolean;
  hasCertContents: boolean;
  signers: string[];
  reasons: string[];
  dates: string[];
}

export function VerifyPdfSignaturesTool() {
  const [result, setResult] = useState<SignatureReport | null>(null);
  const [error, setError] = useState('');

  const load = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError('');
    try {
      const raw = new TextDecoder('latin1').decode(new Uint8Array(await f.arrayBuffer()));
      const matches = raw.match(/\/Type\s*\/Sig\b/g) || [];
      const byteRanges = raw.match(/\/ByteRange\s*\[/g) || [];
      const subFilters = [...new Set([...raw.matchAll(/\/SubFilter\s*\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]))];
      const signers = [...new Set([...raw.matchAll(/\/Name\s*\(([^)]{1,80})\)/g)].map((m) => m[1]))].slice(0, 5);
      const reasons = [...new Set([...raw.matchAll(/\/Reason\s*\(([^)]{1,120})\)/g)].map((m) => m[1]))].slice(0, 5);
      const dates = [...new Set([...raw.matchAll(/\/M\s*\((D:[^)]{4,30})\)/g)].map((m) => m[1]))].slice(0, 5);
      const hasCertContents = /\/Contents\s*<[0-9A-Fa-f]{40,}>/.test(raw);
      setResult({
        found: matches.length > 0 || byteRanges.length > 0,
        count: Math.max(matches.length, byteRanges.length),
        subFilters,
        hasByteRange: byteRanges.length > 0,
        hasCertContents,
        signers,
        reasons,
        dates,
      });
    } catch (err) {
      setError(err instanceof Error ? `Signature scan failed: ${err.message}` : 'Invalid PDF file.');
      setResult(null);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label="Upload PDF to inspect embedded digital signatures & certificates" onFiles={load} />
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {result && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {result.found ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-amber-500" />}
            {result.found
              ? `Detected ${result.count} embedded digital signature entry(ies).`
              : 'No embedded cryptographic signature dictionaries (/Type /Sig) detected.'}
          </div>
          {result.found && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500">ByteRange Integrity Marker</div>
                <div className="font-semibold">{result.hasByteRange ? 'Present' : 'Missing'}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500">Signature / Certificate Hex Block</div>
                <div className="font-semibold">{result.hasCertContents ? 'Embedded PKCS#7/CMS block found' : 'Not detected'}</div>
              </div>
            </div>
          )}
          {result.subFilters.length > 0 && <div className="font-mono text-slate-600 dark:text-slate-300">SubFilters: {result.subFilters.join(', ')}</div>}
          {result.signers.length > 0 && <div className="text-slate-600 dark:text-slate-300">Signer Name(s): <strong>{result.signers.join(', ')}</strong></div>}
          {result.reasons.length > 0 && <div className="text-slate-600 dark:text-slate-300">Reason(s): {result.reasons.join(' • ')}</div>}
          {result.dates.length > 0 && <div className="font-mono text-slate-600 dark:text-slate-300">Timestamp(s): {result.dates.join(', ')}</div>}
          <p className="text-slate-500 pt-1">Note: Full X.509 certificate chain trust validation against root CAs requires a desktop PKI store (e.g., Adobe Acrobat) or a server-side validator.</p>
        </div>
      )}
    </div>
  );
}

export function SetViewerPreferencesTool() {
  const [file, setFile] = useState<File | null>(null);
  const [pageMode, setPageMode] = useState('UseNone');
  const [pageLayout, setPageLayout] = useState('SinglePage');
  const [zoomMode, setZoomMode] = useState<'default' | 'Fit' | 'FitH' | 'FitV' | '100'>('Fit');
  const [hideToolbar, setHideToolbar] = useState(false);
  const [hideMenubar, setHideMenubar] = useState(false);
  const [hideWindowUI, setHideWindowUI] = useState(false);
  const [fitWindow, setFitWindow] = useState(true);
  const [centerWindow, setCenterWindow] = useState(true);
  const [displayTitle, setDisplayTitle] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!file) return;
    setBusy(true);
    setDone(false);
    setError('');
    try {
      const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const vp = doc.context.obj({
        HideToolbar: hideToolbar,
        HideMenubar: hideMenubar,
        HideWindowUI: hideWindowUI,
        FitWindow: fitWindow,
        CenterWindow: centerWindow,
        DisplayDocTitle: displayTitle,
      });
      doc.catalog.set(PDFName.of('ViewerPreferences'), vp);
      doc.catalog.set(PDFName.of('PageMode'), PDFName.of(pageMode));
      doc.catalog.set(PDFName.of('PageLayout'), PDFName.of(pageLayout));

      if (zoomMode !== 'default' && doc.getPageCount() > 0) {
        const firstPageRef = doc.getPage(0).ref;
        let openAction: PDFArray;
        if (zoomMode === '100') {
          openAction = doc.context.obj([firstPageRef, PDFName.of('XYZ'), null, null, PDFNumber.of(1)]);
        } else {
          openAction = doc.context.obj([firstPageRef, PDFName.of(zoomMode)]);
        }
        doc.catalog.set(PDFName.of('OpenAction'), openAction);
      }

      const bytes = await doc.save();
      downloadBlob(sanitizeOutputFilename(`prefs-${file.name}`), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }));
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply viewer preferences.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropzone accept=".pdf,application/pdf" label={file ? `Selected: ${file.name} (${formatBytes(file.size)})` : 'Upload PDF to set ViewerPreferences & initial layout'} onFiles={(fs) => { setFile(fs[0]); setDone(false); setError(''); }} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <label className="space-y-1">
          <span className="font-medium text-slate-600 dark:text-slate-300">Initial Page Mode</span>
          <select value={pageMode} onChange={(e) => setPageMode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="UseNone">Default (page only)</option>
            <option value="UseOutlines">Open bookmarks panel</option>
            <option value="UseThumbs">Open thumbnails panel</option>
            <option value="FullScreen">Open in full screen</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium text-slate-600 dark:text-slate-300">Page Layout</span>
          <select value={pageLayout} onChange={(e) => setPageLayout(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="SinglePage">Single page</option>
            <option value="OneColumn">Continuous single column</option>
            <option value="TwoColumnLeft">Two-column continuous</option>
            <option value="TwoPageLeft">Two-page facing</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium text-slate-600 dark:text-slate-300">Initial Fit / Zoom</span>
          <select value={zoomMode} onChange={(e) => setZoomMode(e.target.value as 'default' | 'Fit' | 'FitH' | 'FitV' | '100')} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
            <option value="Fit">Fit entire page</option>
            <option value="FitH">Fit width</option>
            <option value="FitV">Fit height</option>
            <option value="100">Actual size (100%)</option>
            <option value="default">Leave unchanged</option>
          </select>
        </label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={displayTitle} onChange={(e) => setDisplayTitle(e.target.checked)} /> Display document title in window bar</label>
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={fitWindow} onChange={(e) => setFitWindow(e.target.checked)} /> Fit window to first page</label>
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={centerWindow} onChange={(e) => setCenterWindow(e.target.checked)} /> Center viewer window on screen</label>
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={hideToolbar} onChange={(e) => setHideToolbar(e.target.checked)} /> Hide viewer toolbar</label>
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={hideMenubar} onChange={(e) => setHideMenubar(e.target.checked)} /> Hide viewer menubar</label>
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={hideWindowUI} onChange={(e) => setHideWindowUI(e.target.checked)} /> Hide window UI elements</label>
      </div>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {done && <p className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="w-4 h-4" /> Viewer preferences saved into downloaded PDF.</p>}
      <div className="flex justify-end">
        <button type="button" disabled={!file || busy} onClick={apply} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Save Viewer Preferences
        </button>
      </div>
    </div>
  );
}
