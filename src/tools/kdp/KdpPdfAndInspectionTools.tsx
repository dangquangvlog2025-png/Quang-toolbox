import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  FilePlus2,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  KDP_TRIM_SIZES,
  calcMinimumMargins,
  inToMm,
  ptToIn,
  type KdpBookFormat,
} from '../../data/kdpSpecs';
import {
  addKdpPageNumbers,
  buildTrimmedPdfFromPages,
  inspectPdfPreflight,
  mergeKdpPdfs,
  parsePageRangeSpec,
  reorderOrExtractPdfPages,
  type PdfPreflightReport,
  type TrimPdfPageInput,
} from '../../utils/kdpGenerators';
import {
  getStudioAssets,
  getStudioCoverArtwork,
  getStudioInteriorPdf,
  getStudioProject,
  setStudioInteriorPdf,
  subscribeStudioProject,
  updateStudioProject,
  type StudioAssetPage,
} from '../../utils/kdpStudioStore';
import { downloadBlob, downloadTextFile } from '../../utils/browser';
import { formatBytes, loadPdfDocument, renderPdfPageToCanvas } from '../../utils/pdfjs';
import {
  KdpComplianceNotice,
  KdpCopyrightAttestation,
  KdpError,
  KdpKvTable,
  KdpNextStepLink,
  KdpStatGrid,
  KdpWarning,
  kdpInputClass,
  kdpLabelClass,
  kdpTextareaClass,
} from '../../components/kdp/KdpPrimitives';

const MAX_PDF_BYTES = 80 * 1024 * 1024;
const MAX_IMG_BYTES = 15 * 1024 * 1024;

interface BuilderPageItem extends TrimPdfPageInput {
  id: string;
  label: string;
}

// ============================================================================
// 9. KDP INTERIOR PDF BUILDER
// ============================================================================

export function KdpInteriorPdfBuilderTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [trimWidthIn, setTrimWidthIn] = useState(studio.trimWidthIn);
  const [trimHeightIn, setTrimHeightIn] = useState(studio.trimHeightIn);
  const [marginIn, setMarginIn] = useState(Math.max(0.375, studio.insideMarginIn));
  const [bleed, setBleed] = useState(studio.bleed);
  const [backgroundHex, setBackgroundHex] = useState('#ffffff');
  const [attested, setAttested] = useState(true);
  const [pages, setPages] = useState<BuilderPageItem[]>([
    {
      id: 'init-title',
      label: 'Title Page',
      kind: 'text',
      title: studio.bookTitle || 'My KDP Interior Book',
      body: `By ${studio.author || 'Author Name'}\n\nPrepared in QUANG TOOLBOX KDP Publishing Studio.`,
    },
    {
      id: 'init-copy',
      label: 'Copyright Page',
      kind: 'text',
      title: 'Copyright Notice',
      body: `Copyright © ${new Date().getFullYear()} ${studio.author || 'Author Name'}.\nAll rights reserved.\nNo part of this publication may be reproduced without permission.`,
    },
  ]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState('');
  const [exportedNote, setExportedNote] = useState('');
  const [studioAssets, setStudioAssets] = useState<StudioAssetPage[]>(() => getStudioAssets());

  useEffect(() => {
    return subscribeStudioProject(() => {
      setStudioAssets(getStudioAssets());
    });
  }, []);

  const syncSpecsFromStudio = () => {
    const p = getStudioProject();
    setTrimWidthIn(p.trimWidthIn);
    setTrimHeightIn(p.trimHeightIn);
    setMarginIn(Math.max(0.375, p.insideMarginIn));
    setBleed(p.bleed);
    setStudioAssets(getStudioAssets());
    setExportedNote('Synced trim size, safe margin, and bleed settings from active Studio Project.');
  };

  const current = pages[selectedIdx] || pages[0];

  const addTextPage = () => {
    const next: BuilderPageItem = {
      id: `txt-${Date.now()}-${pages.length}`,
      label: `Chapter / Text Page ${pages.length + 1}`,
      kind: 'text',
      title: `Chapter ${pages.length + 1}`,
      body: 'Write or paste your manuscript text here...',
    };
    setPages((prev) => [...prev, next]);
    setSelectedIdx(pages.length);
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (!attested) {
      setError('Please confirm the copyright attestation before uploading artwork.');
      return;
    }
    const files = Array.from(e.target.files || []);
    setError('');
    files.forEach((file) => {
      if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
        setError('Interior PDF Builder supports PNG and JPEG images directly (convert WebP/SVG first if needed).');
        return;
      }
      if (file.size > MAX_IMG_BYTES) {
        setError(`"${file.name}" exceeds the 15 MB per-image limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setPages((prev) => [
          ...prev,
          {
            id: `img-${Date.now()}-${Math.random()}`,
            label: file.name,
            kind: 'image',
            imageDataUrl: String(reader.result),
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const importStudioAsset = (asset: StudioAssetPage, copies = 1) => {
    const additions: BuilderPageItem[] = Array.from({ length: copies }, (_, idx) => ({
      id: `studio-${asset.id}-${Date.now()}-${idx}`,
      label: copies > 1 ? `${asset.title} (#${idx + 1})` : asset.title,
      kind: 'image',
      imageDataUrl: asset.dataUrl,
    }));
    setPages((prev) => [...prev, ...additions]);
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    const copy = [...pages];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setPages(copy);
    setSelectedIdx(target);
  };

  const removePage = (idx: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx((prev) => Math.max(0, Math.min(prev, pages.length - 2)));
  };

  const updateCurrent = (patch: Partial<BuilderPageItem>) => {
    setPages((prev) => prev.map((p, idx) => (idx === selectedIdx ? { ...p, ...patch } : p)));
  };

  const exportPdf = async () => {
    if (pages.length === 0) return;
    setError('');
    setExportedNote('');
    setProgress({ done: 0, total: pages.length });
    try {
      const bytes = await buildTrimmedPdfFromPages(pages, {
        widthIn: trimWidthIn,
        heightIn: trimHeightIn,
        marginIn,
        bleedIn: bleed ? 0.125 : 0,
        backgroundHex,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      const filename = `kdp-interior-${trimWidthIn}x${trimHeightIn}-${pages.length}p.pdf`;
      setStudioInteriorPdf(filename, bytes);
      updateStudioProject({
        trimWidthIn,
        trimHeightIn,
        bleed,
        pageCount: pages.length,
        insideMarginIn: marginIn,
      });
      downloadBlob(filename, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setExportedNote(`Generated ${filename} (${pages.length} pages) and pushed to Studio Preflight & Previewer.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build interior PDF.');
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="int-trim" className={kdpLabelClass}>Trim Size</label>
          <select
            id="int-trim"
            value={`${trimWidthIn}x${trimHeightIn}`}
            onChange={(e) => {
              const found = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (found) {
                setTrimWidthIn(found.widthIn);
                setTrimHeightIn(found.heightIn);
              }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => (
              <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="int-margin" className={kdpLabelClass}>Safe Margin (in)</label>
          <input id="int-margin" type="number" min={0.25} max={2} step={0.025} value={marginIn} onChange={(e) => setMarginIn(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="int-bg" className={kdpLabelClass}>Page Background</label>
          <input id="int-bg" type="color" value={backgroundHex} onChange={(e) => setBackgroundHex(e.target.value)} className="w-full h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer" />
        </div>
        <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer self-end">
          <input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span className="text-sm text-slate-700 dark:text-slate-200">Include Bleed (+0.125&quot;)</span>
        </label>
      </div>

      <KdpCopyrightAttestation checked={attested} onChange={setAttested} />

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={addTextPage} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <Plus className="w-4 h-4" /> Add Text Page
        </button>
        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <Upload className="w-4 h-4" /> Import PNG/JPEG Pages
          <input type="file" multiple accept="image/png,image/jpeg" onChange={handleImageUpload} className="hidden" />
        </label>
        <button type="button" onClick={syncSpecsFromStudio} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Sync Trim &amp; Margins
        </button>
        <button type="button" onClick={() => setStudioAssets(getStudioAssets())} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
          <Layers className="w-3.5 h-3.5" /> Refresh Studio Assets ({studioAssets.length})
        </button>
      </div>

      {studioAssets.length > 0 && (
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Studio Queue Ready to Insert (Lined Paper, Dot Grid, Planners, Artwork)</div>
          <div className="flex flex-wrap gap-2">
            {studioAssets.map((a) => (
              <div key={a.id} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                <span className="font-medium truncate max-w-[140px]">{a.title}</span>
                <button type="button" onClick={() => importStudioAsset(a, 1)} className="px-2 py-0.5 rounded bg-slate-900 dark:bg-blue-600 text-white cursor-pointer">+1</button>
                <button type="button" onClick={() => importStudioAsset(a, 10)} className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 cursor-pointer">+10</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <KdpError message={error} />}
      {pages.length < 24 && (
        <KdpWarning>
          Current document has {pages.length} page(s). Add more pages or duplicate templates to reach Amazon KDP&apos;s paperback minimum of 24 pages (75 for hardcover).
        </KdpWarning>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {pages.map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer ${
                idx === selectedIdx
                  ? 'border-slate-900 dark:border-blue-500 bg-slate-100 dark:bg-slate-800'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950'
              }`}
              onClick={() => setSelectedIdx(idx)}
            >
              <div className="min-w-0">
                <div className="text-xs font-mono text-slate-400">Page {idx + 1} · {p.kind.toUpperCase()}</div>
                <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{p.label}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button type="button" aria-label="Move up" onClick={() => movePage(idx, -1)} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button type="button" aria-label="Move down" onClick={() => movePage(idx, 1)} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                <button type="button" aria-label="Delete" onClick={() => removePage(idx)} className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 space-y-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
          {current && (
            <>
              <div className="text-xs font-semibold text-slate-500">Editing Page {selectedIdx + 1} of {pages.length} ({trimWidthIn}&quot; × {trimHeightIn}&quot;)</div>
              {current.kind === 'text' ? (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="pg-title" className={kdpLabelClass}>Page Heading</label>
                    <input id="pg-title" type="text" value={current.title || ''} onChange={(e) => updateCurrent({ title: e.target.value, label: e.target.value || `Text Page ${selectedIdx + 1}` })} className={kdpInputClass} />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="pg-body" className={kdpLabelClass}>Page Body Copy</label>
                    <textarea id="pg-body" rows={8} value={current.body || ''} onChange={(e) => updateCurrent({ body: e.target.value })} className={kdpTextareaClass} />
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex justify-center" style={{ backgroundColor: backgroundHex }}>
                  <img src={current.imageDataUrl} alt={current.label} className="max-h-[300px] object-contain border border-dashed border-blue-400 p-2" />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {progress && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>Compiling Print-Ready PDF...</span>
            <span className="font-mono">{progress.done}/{progress.total} pages</span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-blue-600 transition-all" style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }} />
          </div>
        </div>
      )}

      {exportedNote && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportedNote}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={exportPdf}
          disabled={Boolean(progress)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export Print-Ready Interior PDF ({pages.length}p)
        </button>
      </div>

      <KdpNextStepLink label="Run PDF Preflight Checker" to="/tool/kdp-pdf-preflight-checker" />
    </div>
  );
}

// ============================================================================
// 10. PDF PREFLIGHT CHECKER
// ============================================================================

export function PdfPreflightCheckerTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [format, setFormat] = useState<KdpBookFormat>(studio.format);
  const [trimWidthIn, setTrimWidthIn] = useState(studio.trimWidthIn);
  const [trimHeightIn, setTrimHeightIn] = useState(studio.trimHeightIn);
  const [bleed, setBleed] = useState(studio.bleed);
  const [report, setReport] = useState<PdfPreflightReport | null>(null);
  const [studioPdfName, setStudioPdfName] = useState<string>(() => getStudioInteriorPdf()?.name || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return subscribeStudioProject(() => {
      setStudioPdfName(getStudioInteriorPdf()?.name || '');
    });
  }, []);

  const syncExpectedFromStudio = () => {
    const p = getStudioProject();
    setFormat(p.format);
    setTrimWidthIn(p.trimWidthIn);
    setTrimHeightIn(p.trimHeightIn);
    setBleed(p.bleed);
    setStudioPdfName(getStudioInteriorPdf()?.name || '');
  };

  const runInspection = async (filename: string, bytes: Uint8Array) => {
    setBusy(true);
    setError('');
    try {
      const res = await inspectPdfPreflight(bytes, {
        filename,
        expectedTrimWidthIn: trimWidthIn,
        expectedTrimHeightIn: trimHeightIn,
        bleed,
        format,
      });
      setReport(res);
      updateStudioProject({
        pageCount: res.pageCount || studio.pageCount,
        preflightSummary: {
          filename,
          pages: res.pageCount,
          trimMatch: !res.issues.some((i) => i.code === 'TRIM_BLEED_MISMATCH' || i.code === 'MIXED_PAGE_SIZES'),
          errorCount: res.issues.filter((i) => i.severity === 'error').length,
          warningCount: res.issues.filter((i) => i.severity === 'warning').length,
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse PDF for preflight checks.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PDF_BYTES) {
      setError('File exceeds 80 MB.');
      return;
    }
    const buf = await file.arrayBuffer();
    await runInspection(file.name, new Uint8Array(buf));
    e.target.value = '';
  };

  const loadFromStudio = async () => {
    const item = getStudioInteriorPdf();
    if (!item) {
      setError('No interior PDF in the active Studio session yet. Export one from Interior PDF Builder or Coloring Book Builder first, or upload any PDF below.');
      return;
    }
    await runInspection(item.name, item.bytes);
  };

  const downloadReportTxt = () => {
    if (!report) return;
    const lines = [
      `AMAZON KDP PDF PREFLIGHT VALIDATION REPORT`,
      `File: ${report.filename}`,
      `Checked: ${new Date().toISOString()}`,
      `Pages: ${report.pageCount}`,
      `Detected Page Size: ${report.detectedTrimWidthIn.toFixed(3)}" x ${report.detectedTrimHeightIn.toFixed(3)}"`,
      `Expected Trim: ${trimWidthIn}" x ${trimHeightIn}" (${bleed ? 'with bleed' : 'no bleed'}, ${format})`,
      ``,
      `FINDINGS:`,
      ...report.issues.map((i) => `[${i.severity.toUpperCase()}] (${i.code}) ${i.message}`),
      ``,
      `FONTS DETECTED (${report.fontsDetected.length}):`,
      ...report.fontsDetected.map((f) => `- ${f.name}: ${f.embedded === true ? 'Embedded' : f.embedded === 'standard-14' ? 'Standard-14' : 'NOT EMBEDDED'}`),
      ``,
      `IMAGES DETECTED (${report.imagesDetected.length}):`,
      ...report.imagesDetected.map((img) => `- Page ${img.page}: ${img.widthPx}x${img.heightPx}px (~${img.estimatedDpiAtPageWidth} DPI at page width)`),
    ];
    downloadTextFile(`${report.filename.replace(/\.pdf$/i, '')}-preflight-report.txt`, lines.join('\n'));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="pre-fmt" className={kdpLabelClass}>Target Format</label>
          <select id="pre-fmt" value={format} onChange={(e) => setFormat(e.target.value as KdpBookFormat)} className={kdpInputClass}>
            <option value="paperback">Paperback</option>
            <option value="hardcover">Hardcover</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pre-trim" className={kdpLabelClass}>Expected Trim Size</label>
          <select
            id="pre-trim"
            value={`${trimWidthIn}x${trimHeightIn}`}
            onChange={(e) => {
              const found = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (found) {
                setTrimWidthIn(found.widthIn);
                setTrimHeightIn(found.heightIn);
              }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => (
              <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer self-end">
          <input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          <span className="text-sm text-slate-700 dark:text-slate-200">Expect Full Bleed (+0.125&quot;)</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <Upload className="w-4 h-4" /> {busy ? 'Inspecting...' : 'Upload PDF to Check'}
          <input type="file" accept="application/pdf" onChange={handleFile} className="hidden" />
        </label>
        <button
          type="button"
          onClick={loadFromStudio}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" /> {studioPdfName ? `Inspect Studio PDF (${studioPdfName})` : 'Inspect Latest Studio Interior PDF'}
        </button>
        <button
          type="button"
          onClick={syncExpectedFromStudio}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Sync Studio Trim
        </button>
        {report && (
          <button
            type="button"
            onClick={downloadReportTxt}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download Validation Report (.txt)
          </button>
        )}
      </div>

      {error && <KdpError message={error} />}

      {report && (
        <div className="space-y-5">
          <KdpStatGrid
            stats={[
              { label: 'Total Pages', value: report.pageCount, highlight: true },
              { label: 'Detected Trim', value: `${report.detectedTrimWidthIn.toFixed(2)}" × ${report.detectedTrimHeightIn.toFixed(2)}"` },
              { label: 'Errors', value: report.issues.filter((i) => i.severity === 'error').length },
              { label: 'Warnings', value: report.issues.filter((i) => i.severity === 'warning').length },
            ]}
          />

          <div className="space-y-2">
            {report.issues.map((issue, i) => (
              <div
                key={i}
                className={`p-3.5 rounded-lg border text-sm ${
                  issue.severity === 'error'
                    ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200'
                    : issue.severity === 'warning'
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                }`}
              >
                <span className="font-mono text-xs font-bold uppercase mr-2">[{issue.severity}]</span>
                {issue.message}
              </div>
            ))}
          </div>

          <KdpKvTable
            rows={[
              { label: 'Uniform Page Dimensions', value: report.uniformDimensions ? 'Yes (All pages match)' : 'No (Mixed dimensions found)' },
              { label: 'Consistent Orientation', value: report.orientationsConsistent ? 'Yes' : 'Mixed portrait & landscape' },
              { label: 'Detected Fonts', value: report.fontsDetected.length ? report.fontsDetected.map((f) => `${f.name} (${f.embedded})`).join(', ') : 'None (Vector/Raster-only PDF)' },
              { label: 'Embedded Image XObjects', value: `${report.imagesDetected.length} raster objects inspected` },
            ]}
          />
        </div>
      )}

      <KdpNextStepLink label="Send Preflight Status to Publishing Checklist" to="/tool/kdp-publishing-checklist" />
    </div>
  );
}

// ============================================================================
// 11. IMAGE DPI CHECKER
// ============================================================================

interface CheckedImageDpi {
  name: string;
  sizeBytes: number;
  widthPx: number;
  heightPx: number;
  effDpiW: number;
  effDpiH: number;
  minDpi: number;
  status: 'pass' | 'borderline' | 'low';
  previewUrl: string;
}

export function ImageDpiCheckerTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [targetWIn, setTargetWIn] = useState(studio.trimWidthIn);
  const [targetHIn, setTargetHIn] = useState(studio.trimHeightIn);
  const [attested, setAttested] = useState(true);
  const [items, setItems] = useState<CheckedImageDpi[]>([]);
  const [error, setError] = useState('');

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (!attested) {
      setError('Confirm copyright attestation before uploading images.');
      return;
    }
    const files = Array.from(e.target.files || []);
    setError('');
    files.forEach((file) => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        setError('Supported formats: PNG, JPEG, WebP.');
        return;
      }
      if (file.size > MAX_IMG_BYTES) {
        setError(`${file.name} exceeds 15 MB.`);
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => setError(`Could not read "${file.name}".`);
      reader.onload = () => {
        const url = String(reader.result);
        const img = new Image();
        img.onerror = () => setError(`Could not decode "${file.name}" as PNG, JPEG, or WebP.`);
        img.onload = () => {
          const dpiW = Math.round(img.naturalWidth / Math.max(0.25, targetWIn));
          const dpiH = Math.round(img.naturalHeight / Math.max(0.25, targetHIn));
          const minDpi = Math.min(dpiW, dpiH);
          const status = minDpi >= 300 ? 'pass' : minDpi >= 200 ? 'borderline' : 'low';
          setItems((prev) => [
            {
              name: file.name,
              sizeBytes: file.size,
              widthPx: img.naturalWidth,
              heightPx: img.naturalHeight,
              effDpiW: dpiW,
              effDpiH: dpiH,
              minDpi,
              status,
              previewUrl: url,
            },
            ...prev,
          ]);
        };
        img.src = url;
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="dpi-preset" className={kdpLabelClass}>Print Size Preset</label>
          <select
            id="dpi-preset"
            value={`${targetWIn}x${targetHIn}`}
            onChange={(e) => {
              const found = KDP_TRIM_SIZES.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
              if (found) {
                setTargetWIn(found.widthIn);
                setTargetHIn(found.heightIn);
              }
            }}
            className={kdpInputClass}
          >
            {KDP_TRIM_SIZES.map((t) => (
              <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="dpi-w" className={kdpLabelClass}>Print Width (in)</label>
          <input id="dpi-w" type="number" min={0.5} max={24} step={0.1} value={targetWIn} onChange={(e) => setTargetWIn(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="dpi-h" className={kdpLabelClass}>Print Height (in)</label>
          <input id="dpi-h" type="number" min={0.5} max={24} step={0.1} value={targetHIn} onChange={(e) => setTargetHIn(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
      </div>

      <KdpCopyrightAttestation checked={attested} onChange={setAttested} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
          <Upload className="w-4 h-4" /> Analyze PNG / JPEG / WebP Images
          <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" />
        </label>
        <div className="text-xs font-mono text-slate-500">
          Minimum 300 DPI Target: {Math.round(targetWIn * 300)} × {Math.round(targetHIn * 300)} px ({inToMm(targetWIn).toFixed(1)} × {inToMm(targetHIn).toFixed(1)} mm)
        </div>
      </div>

      {error && <KdpError message={error} />}

      {items.length > 0 && (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const curW = Math.round(item.widthPx / Math.max(0.25, targetWIn));
            const curH = Math.round(item.heightPx / Math.max(0.25, targetHIn));
            const curMin = Math.min(curW, curH);
            return (
              <div key={`${item.name}-${idx}`} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={item.previewUrl} alt={item.name} className="w-14 h-14 object-cover rounded border border-slate-200 dark:border-slate-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.name}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      {item.widthPx} × {item.heightPx} px · {formatBytes(item.sizeBytes)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right font-mono">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{curMin} effective DPI</div>
                    <div className="text-[11px] text-slate-500">W: {curW} DPI · H: {curH} DPI</div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      curMin >= 300
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                    }`}
                  >
                    {curMin >= 300 ? 'KDP Ready (≥300 DPI)' : 'Too Low (<300 DPI)'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 12. PDF PAGE NUMBERING TOOL
// ============================================================================

export function KdpPdfPageNumberingTool() {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [filename, setFilename] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [skipFirstPages, setSkipFirstPages] = useState(2);
  const [startNumber, setStartNumber] = useState(1);
  const [position, setPosition] = useState<'bottom' | 'top'>('bottom');
  const [alignment, setAlignment] = useState<'center' | 'left' | 'right' | 'mirror-outside'>('mirror-outside');
  const [fontFamily, setFontFamily] = useState<'Helvetica' | 'TimesRoman' | 'Courier'>('Helvetica');
  const [fontSize, setFontSize] = useState(10);
  const [marginEdgeIn, setMarginEdgeIn] = useState(0.35);
  const [previewPage, setPreviewPage] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadBytes = async (name: string, bytes: Uint8Array) => {
    setError('');
    try {
      const numbered = await addKdpPageNumbers(bytes, {
        skipFirstPages,
        startNumber,
        position,
        alignment,
        fontFamily,
        fontSize,
        marginEdgeIn,
      });
      const pdfDoc = await loadPdfDocument(numbered.buffer as ArrayBuffer);
      setPdfBytes(bytes);
      setFilename(name);
      setPageCount(pdfDoc.numPages);
      setPreviewPage(Math.min(pdfDoc.numPages, Math.max(1, skipFirstPages + 1)));
      await pdfDoc.cleanup();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read PDF.');
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      if (!pdfBytes || !canvasRef.current) return;
      try {
        const numbered = await addKdpPageNumbers(pdfBytes, {
          skipFirstPages,
          startNumber,
          position,
          alignment,
          fontFamily,
          fontSize,
          marginEdgeIn,
        });
        const doc = await loadPdfDocument(numbered.buffer as ArrayBuffer);
        const safePage = Math.max(1, Math.min(doc.numPages, previewPage));
        const rendered = await renderPdfPageToCanvas(doc, safePage, 1.1);
        await doc.cleanup();
        if (!active || !canvasRef.current) return;
        const target = canvasRef.current;
        target.width = rendered.width;
        target.height = rendered.height;
        target.getContext('2d')?.drawImage(rendered, 0, 0);
      } catch {
        // Ignore transient preview errors
      }
    })();
    return () => {
      active = false;
    };
  }, [pdfBytes, skipFirstPages, startNumber, position, alignment, fontFamily, fontSize, marginEdgeIn, previewPage]);

  const exportNumbered = async () => {
    if (!pdfBytes) return;
    setBusy(true);
    try {
      const out = await addKdpPageNumbers(pdfBytes, {
        skipFirstPages,
        startNumber,
        position,
        alignment,
        fontFamily,
        fontSize,
        marginEdgeIn,
      });
      const outName = filename.replace(/\.pdf$/i, '') + '-numbered.pdf';
      setStudioInteriorPdf(outName, out);
      downloadBlob(outName, new Blob([out as BlobPart], { type: 'application/pdf' }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer">
          <Upload className="w-4 h-4" /> Upload Interior PDF
          <input
            type="file"
            accept="application/pdf"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                if (f.size > MAX_PDF_BYTES) {
                  setError(`"${f.name}" exceeds the 80 MB limit.`);
                } else {
                  await loadBytes(f.name, new Uint8Array(await f.arrayBuffer()));
                }
              }
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
        <button
          type="button"
          onClick={() => {
            const st = getStudioInteriorPdf();
            if (!st) setError('No active Studio Interior PDF found. Upload a PDF above.');
            else loadBytes(st.name, st.bytes);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" /> Load Studio Interior PDF
        </button>
      </div>

      {error && <KdpError message={error} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="pn-skip" className={kdpLabelClass}>Skip Cover / Front Matter Pages</label>
          <input id="pn-skip" type="number" min={0} max={50} value={skipFirstPages} onChange={(e) => setSkipFirstPages(Math.max(0, Number(e.target.value)))} className={`${kdpInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pn-start" className={kdpLabelClass}>Starting Page Number</label>
          <input id="pn-start" type="number" min={1} max={9999} value={startNumber} onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value)))} className={`${kdpInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pn-pos" className={kdpLabelClass}>Vertical Position</label>
          <select id="pn-pos" value={position} onChange={(e) => setPosition(e.target.value as 'bottom' | 'top')} className={kdpInputClass}>
            <option value="bottom">Bottom Margin</option>
            <option value="top">Top Header</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pn-align" className={kdpLabelClass}>Horizontal Alignment</label>
          <select id="pn-align" value={alignment} onChange={(e) => setAlignment(e.target.value as 'center' | 'left' | 'right' | 'mirror-outside')} className={kdpInputClass}>
            <option value="mirror-outside">Mirrored Outside (KDP Book Standard)</option>
            <option value="center">Center</option>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pn-font" className={kdpLabelClass}>Font Family</label>
          <select id="pn-font" value={fontFamily} onChange={(e) => setFontFamily(e.target.value as 'Helvetica' | 'TimesRoman' | 'Courier')} className={kdpInputClass}>
            <option value="Helvetica">Helvetica (Sans)</option>
            <option value="TimesRoman">Times Roman (Serif)</option>
            <option value="Courier">Courier (Mono)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pn-size" className={kdpLabelClass}>Font Size (pt)</label>
          <input id="pn-size" type="number" min={7} max={24} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pn-edge" className={kdpLabelClass}>Edge Offset (in)</label>
          <input id="pn-edge" type="number" min={0.25} max={1.25} step={0.05} value={marginEdgeIn} onChange={(e) => setMarginEdgeIn(Number(e.target.value))} className={`${kdpInputClass} font-mono`} />
        </div>
      </div>

      {pdfBytes && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono">
              <button type="button" onClick={() => setPreviewPage((p) => Math.max(1, p - 1))} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"><ArrowLeft className="w-3.5 h-3.5" /></button>
              <span>Preview Page {previewPage} / {pageCount}</span>
              <button type="button" onClick={() => setPreviewPage((p) => Math.min(pageCount, p + 1))} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"><ArrowRight className="w-3.5 h-3.5" /></button>
            </div>
            <button type="button" disabled={busy} onClick={exportNumbered} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer">
              <Download className="w-4 h-4" /> Export Numbered PDF
            </button>
          </div>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-auto">
            <canvas ref={canvasRef} className="max-w-full max-h-[420px] w-auto h-auto object-contain shadow-md bg-white" />
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 13. PDF MERGE & SPLIT
// ============================================================================

export function KdpPdfMergeSplitTool() {
  const [mode, setMode] = useState<'merge' | 'split'>('merge');
  const [mergeFiles, setMergeFiles] = useState<Array<{ name: string; bytes: Uint8Array }>>([]);
  const [splitBytes, setSplitBytes] = useState<Uint8Array | null>(null);
  const [splitName, setSplitName] = useState('');
  const [splitPages, setSplitPages] = useState<number[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [rangeText, setRangeText] = useState('');
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleMergeUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setError('');
    for (const f of files) {
      if (f.size > MAX_PDF_BYTES) {
        setError(`"${f.name}" exceeds the 80 MB limit.`);
        continue;
      }
      const bytes = new Uint8Array(await f.arrayBuffer());
      setMergeFiles((prev) => [...prev, { name: f.name, bytes }]);
    }
    e.target.value = '';
  };

  const runMerge = async () => {
    if (mergeFiles.length < 2) {
      setError('Add at least 2 PDFs to merge.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const merged = await mergeKdpPdfs(mergeFiles.map((f) => f.bytes));
      setStudioInteriorPdf('kdp-merged-book.pdf', merged);
      downloadBlob('kdp-merged-book.pdf', new Blob([merged as BlobPart], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Merge failed.');
    } finally {
      setBusy(false);
    }
  };

  const loadSplitBytes = async (name: string, bytes: Uint8Array) => {
    setError('');
    try {
      const doc = await loadPdfDocument(bytes.buffer as ArrayBuffer);
      setSplitBytes(bytes);
      setSplitName(name);
      setTotalPages(doc.numPages);
      setSplitPages(Array.from({ length: doc.numPages }, (_, i) => i + 1));
      setRangeText(`1-${doc.numPages}`);

      const map: Record<number, string> = {};
      const limit = Math.min(doc.numPages, 24);
      for (let p = 1; p <= limit; p++) {
        const canvas = await renderPdfPageToCanvas(doc, p, 0.35);
        map[p] = canvas.toDataURL('image/png');
      }
      await doc.cleanup();
      setThumbs(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the uploaded PDF (ensure it is unencrypted and valid).');
    }
  };

  const handleSplitUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > MAX_PDF_BYTES) {
      setError(`"${f.name}" exceeds the 80 MB limit.`);
      e.target.value = '';
      return;
    }
    const bytes = new Uint8Array(await f.arrayBuffer());
    await loadSplitBytes(f.name, bytes);
    e.target.value = '';
  };

  const applyRangeFilter = () => {
    if (!totalPages) return;
    try {
      const zero = parsePageRangeSpec(rangeText, totalPages);
      setSplitPages(zero.map((i) => i + 1));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid page range.');
    }
  };

  const runSplitExport = async () => {
    if (!splitBytes || splitPages.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const out = await reorderOrExtractPdfPages(splitBytes, splitPages.map((p) => p - 1));
      const outName = splitName.replace(/\.pdf$/i, '') + '-edited.pdf';
      setStudioInteriorPdf(outName, out);
      downloadBlob(outName, new Blob([out as BlobPart], { type: 'application/pdf' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract selected pages.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-900">
        <button type="button" onClick={() => setMode('merge')} className={`px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium cursor-pointer ${mode === 'merge' ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
          Merge Multiple PDFs
        </button>
        <button type="button" onClick={() => setMode('split')} className={`px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium cursor-pointer ${mode === 'split' ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
          Split / Reorder / Delete Pages
        </button>
      </div>

      {error && <KdpError message={error} />}

      {mode === 'merge' ? (
        <div className="space-y-4">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer">
            <Upload className="w-4 h-4" /> Select PDFs to Merge
            <input type="file" multiple accept="application/pdf" onChange={handleMergeUpload} className="hidden" />
          </label>
          {mergeFiles.length > 0 && (
            <div className="space-y-2">
              {mergeFiles.map((f, i) => (
                <div key={`${f.name}-${i}`} className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm">
                  <span className="font-medium truncate">{i + 1}. {f.name} ({formatBytes(f.bytes.byteLength)})</span>
                  <div className="flex items-center gap-1">
                    <button type="button" disabled={i === 0} onClick={() => setMergeFiles((p) => { const c = [...p]; [c[i], c[i - 1]] = [c[i - 1], c[i]]; return c; })} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><ArrowUp className="w-4 h-4" /></button>
                    <button type="button" disabled={i === mergeFiles.length - 1} onClick={() => setMergeFiles((p) => { const c = [...p]; [c[i], c[i + 1]] = [c[i + 1], c[i]]; return c; })} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><ArrowDown className="w-4 h-4" /></button>
                    <button type="button" onClick={() => setMergeFiles((p) => p.filter((_, idx) => idx !== i))} className="p-1.5 rounded text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
              <button type="button" disabled={busy} onClick={runMerge} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
                <Download className="w-4 h-4" /> Merge &amp; Export PDF
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer">
            <Upload className="w-4 h-4" /> Upload PDF to Split / Reorder
            <input type="file" accept="application/pdf" onChange={handleSplitUpload} className="hidden" />
          </label>
          {splitBytes && (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <label htmlFor="sp-range" className={kdpLabelClass}>Page Range / Order (e.g. 1-5, 8, 6)</label>
                  <input id="sp-range" type="text" value={rangeText} onChange={(e) => setRangeText(e.target.value)} className={`${kdpInputClass} font-mono`} />
                </div>
                <button type="button" onClick={applyRangeFilter} className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">Apply Range</button>
                <button type="button" disabled={busy || splitPages.length === 0} onClick={runSplitExport} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
                  <Download className="w-4 h-4" /> Export {splitPages.length} Page(s)
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {splitPages.map((pg, idx) => (
                  <div key={`${pg}-${idx}`} className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col items-center gap-1.5">
                    {thumbs[pg] ? <img src={thumbs[pg]} alt={`Page ${pg}`} className="w-full h-24 object-contain bg-slate-50" /> : <div className="w-full h-24 flex items-center justify-center text-xs font-mono bg-slate-50">Page {pg}</div>}
                    <div className="flex items-center justify-between w-full text-xs font-mono">
                      <span>p.{pg}</span>
                      <div className="flex gap-1">
                        <button type="button" disabled={idx === 0} onClick={() => setSplitPages((p) => { const c = [...p]; [c[idx], c[idx - 1]] = [c[idx - 1], c[idx]]; return c; })} className="px-1 cursor-pointer">←</button>
                        <button type="button" disabled={idx === splitPages.length - 1} onClick={() => setSplitPages((p) => { const c = [...p]; [c[idx], c[idx + 1]] = [c[idx + 1], c[idx]]; return c; })} className="px-1 cursor-pointer">→</button>
                        <button type="button" onClick={() => setSplitPages((p) => p.filter((_, k) => k !== idx))} className="text-rose-600 px-1 cursor-pointer">×</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 14. KDP BOOK PREVIEWER
// ============================================================================

export function KdpBookPreviewerTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [viewMode, setViewMode] = useState<'interior' | 'cover'>('interior');
  const [coverDataUrl, setCoverDataUrl] = useState<string>(() => getStudioCoverArtwork() || '');
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(() => getStudioInteriorPdf()?.bytes || null);
  const [pdfName, setPdfName] = useState<string>(() => getStudioInteriorPdf()?.name || '');
  const [totalPages, setTotalPages] = useState(0);
  const [leftPageNum, setLeftPageNum] = useState(1);
  const [showGuides, setShowGuides] = useState(true);
  const [bleed, setBleed] = useState(studio.bleed);
  const [detectedSize, setDetectedSize] = useState<{ wIn: number; hIn: number } | null>(null);
  const [leftImg, setLeftImg] = useState('');
  const [rightImg, setRightImg] = useState('');

  const reloadFromStudio = () => {
    const p = getStudioProject();
    setBleed(p.bleed);
    const cov = getStudioCoverArtwork();
    if (cov) setCoverDataUrl(cov);
    const pdf = getStudioInteriorPdf();
    if (pdf) {
      setPdfName(pdf.name);
      setPdfBytes(pdf.bytes);
      setLeftPageNum(1);
    }
  };

  useEffect(() => {
    return subscribeStudioProject(() => {
      const cov = getStudioCoverArtwork();
      if (cov) setCoverDataUrl(cov);
      const pdf = getStudioInteriorPdf();
      if (pdf) {
        setPdfName(pdf.name);
        setPdfBytes(pdf.bytes);
      }
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!pdfBytes) return;
      try {
        const doc = await loadPdfDocument(pdfBytes.buffer as ArrayBuffer);
        if (!active) { await doc.cleanup(); return; }
        setTotalPages(doc.numPages);
        const first = await doc.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        setDetectedSize({ wIn: ptToIn(vp.width), hIn: ptToIn(vp.height) });
        first.cleanup();

        const cLeft = await renderPdfPageToCanvas(doc, leftPageNum, 1.0);
        const leftUrl = cLeft.toDataURL('image/png');
        let rightUrl = '';
        if (leftPageNum + 1 <= doc.numPages) {
          const cRight = await renderPdfPageToCanvas(doc, leftPageNum + 1, 1.0);
          rightUrl = cRight.toDataURL('image/png');
        }
        await doc.cleanup();
        if (active) {
          setLeftImg(leftUrl);
          setRightImg(rightUrl);
        }
      } catch {
        // Ignore broken PDF preview
      }
    })();
    return () => {
      active = false;
    };
  }, [pdfBytes, leftPageNum]);

  const mins = calcMinimumMargins(Math.max(24, totalPages || studio.pageCount), bleed);
  const layoutWarnings: string[] = [];
  if (totalPages > 0 && totalPages < (studio.format === 'hardcover' ? 75 : 24)) {
    layoutWarnings.push(`Interior has ${totalPages} pages; minimum is ${studio.format === 'hardcover' ? 75 : 24} pages.`);
  }
  if (detectedSize) {
    const expW = studio.trimWidthIn + (bleed ? 0.125 : 0);
    const expH = studio.trimHeightIn + (bleed ? 0.25 : 0);
    if (Math.abs(detectedSize.wIn - expW) > 0.08 || Math.abs(detectedSize.hIn - expH) > 0.08) {
      layoutWarnings.push(`PDF page size (${detectedSize.wIn.toFixed(2)}" × ${detectedSize.hIn.toFixed(2)}") differs from Studio trim (${expW.toFixed(2)}" × ${expH.toFixed(2)}").`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-900">
          <button type="button" onClick={() => setViewMode('interior')} className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium cursor-pointer ${viewMode === 'interior' ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
            Interior Spread Preview
          </button>
          <button type="button" onClick={() => setViewMode('cover')} className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium cursor-pointer ${viewMode === 'cover' ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
            Full Cover (Back · Spine · Front)
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={reloadFromStudio}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reload Studio Files
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" /> Load Interior PDF
            <input
              type="file"
              accept="application/pdf"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setPdfName(f.name);
                  setLeftPageNum(1);
                  setPdfBytes(new Uint8Array(await f.arrayBuffer()));
                }
              }}
              className="hidden"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" /> Load Cover PNG/JPG
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const r = new FileReader();
                  r.onload = () => setCoverDataUrl(String(r.result));
                  r.readAsDataURL(f);
                }
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Overlay Trim, Gutter &amp; Safe-Area Guides
        </label>
        <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} className="w-4 h-4 accent-slate-900 dark:accent-blue-500" />
          Full-Bleed Guide Mode
        </label>
      </div>

      {layoutWarnings.map((w, i) => (
        <KdpWarning key={i}>{w}</KdpWarning>
      ))}

      {viewMode === 'interior' ? (
        !pdfBytes ? (
          <div className="py-14 px-6 text-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300">
            Upload an interior PDF or generate one in the <span className="font-semibold">Interior PDF Builder</span> / <span className="font-semibold">Coloring Book Builder</span> to preview interactive 2-page book spreads.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-mono">
              <span>{pdfName} · {totalPages} pages · Gutter min {mins.insideIn}&quot;</span>
              <div className="flex items-center gap-2">
                <button type="button" disabled={leftPageNum <= 1} onClick={() => setLeftPageNum((p) => Math.max(1, p - 2))} className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">
                  <ArrowLeft className="w-3.5 h-3.5" /> Prev Spread
                </button>
                <span>Pages {leftPageNum}{rightImg ? `–${leftPageNum + 1}` : ''}</span>
                <button type="button" disabled={leftPageNum + 2 > totalPages} onClick={() => setLeftPageNum((p) => p + 2)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer">
                  Next Spread <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-1 max-w-4xl mx-auto">
              <div className="relative bg-white shadow-md overflow-hidden">
                {leftImg && <img src={leftImg} alt={`Page ${leftPageNum}`} className="w-full h-auto block" />}
                {showGuides && (
                  <div
                    className="pointer-events-none absolute inset-0 border-2 border-dashed border-rose-500/70"
                    style={{
                      paddingTop: `${(mins.topIn / studio.trimHeightIn) * 100}%`,
                      paddingBottom: `${(mins.bottomIn / studio.trimHeightIn) * 100}%`,
                      paddingLeft: `${(mins.outsideIn / studio.trimWidthIn) * 100}%`,
                      paddingRight: `${(mins.insideIn / studio.trimWidthIn) * 100}%`,
                    }}
                  >
                    <div className="w-full h-full border border-dashed border-blue-500/80" />
                  </div>
                )}
              </div>
              <div className="relative bg-white shadow-md overflow-hidden flex items-center justify-center">
                {rightImg ? (
                  <>
                    <img src={rightImg} alt={`Page ${leftPageNum + 1}`} className="w-full h-auto block" />
                    {showGuides && (
                      <div
                        className="pointer-events-none absolute inset-0 border-2 border-dashed border-rose-500/70"
                        style={{
                          paddingTop: `${(mins.topIn / studio.trimHeightIn) * 100}%`,
                          paddingBottom: `${(mins.bottomIn / studio.trimHeightIn) * 100}%`,
                          paddingLeft: `${(mins.insideIn / studio.trimWidthIn) * 100}%`,
                          paddingRight: `${(mins.outsideIn / studio.trimWidthIn) * 100}%`,
                        }}
                      >
                        <div className="w-full h-full border border-dashed border-blue-500/80" />
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-8 text-xs text-slate-400 flex flex-col items-center gap-2">
                    <BookOpen className="w-6 h-6" /> End of Book
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      ) : !coverDataUrl ? (
        <div className="py-14 px-6 text-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300">
          Design a full wrap cover in <span className="font-semibold">KDP Book Cover Designer</span> or upload a cover image above to inspect front, spine, and back cover alignment.
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 relative flex justify-center">
          <div className="relative max-w-full">
            <img src={coverDataUrl} alt="Full wrap KDP cover preview" className="max-h-[460px] w-auto shadow-lg" />
            {showGuides && (
              <div className="pointer-events-none absolute inset-0 border-2 border-dashed border-rose-500/70 flex justify-center">
                <div className="h-full border-x-2 border-dashed border-blue-500/80" style={{ width: `${Math.max(1.5, (studio.spineWidthIn / Math.max(1, studio.coverFullWidthIn)) * 100)}%` }} />
              </div>
            )}
          </div>
        </div>
      )}

      <KdpComplianceNotice>
        <p>Dashed red outlines approximate trim/bleed bounds and dashed blue lines approximate gutter &amp; safe zones. Always perform a final check in Amazon KDP&apos;s own online Print Previewer prior to clicking Publish.</p>
      </KdpComplianceNotice>
    </div>
  );
}
