import { useState, useMemo } from 'react';
import {
  Download,
  Eye,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RotateCw,
  ArrowUp,
  ArrowDown,
  FileOutput,
  RefreshCw,
  Info,
  Layers,
} from 'lucide-react';
import { marked } from 'marked';
import { FileDropzone } from '../ui/FileDropzone';
import { formatBytes } from '../../utils/pdfjs';
import { downloadBlob } from '../../utils/browser';
import { PdfPreviewModal } from './PdfPreviewModal';
import {
  mergePdfBlobs,
  type DocThemeId,
  type FontChoiceId,
  type OrientationId,
  type PageSizeId,
  type PdfOutputResult,
  type SpreadsheetSheet,
} from '../../utils/converters/pdfRenderer';
import {
  convertHeicToPdf,
  convertMarkdownToPdf,
  convertRasterImageToPdf,
  convertSvgToPdf,
  convertTextToPdf,
  convertTiffToPdf,
} from '../../utils/converters/imagesAndText';
import {
  convertDocxToPdf,
  convertEmlToPdf,
  convertEpubToPdf,
  convertOdpOrOdgToPdf,
  convertOdtToPdf,
  convertOfdToPdf,
  convertPptxToPdf,
  convertPublisherToPdf,
  convertRtfToPdf,
  convertSpreadsheetToPdf,
  convertUdfToPdf,
  convertXpsToPdf,
  parseSpreadsheetFile,
} from '../../utils/converters/officeAndDocs';

export type ConverterMode =
  | 'auto'
  | 'word'
  | 'docx'
  | 'doc'
  | 'powerpoint'
  | 'pptx'
  | 'ppt'
  | 'excel'
  | 'xlsx'
  | 'xls'
  | 'publisher'
  | 'pub'
  | 'jpg'
  | 'png'
  | 'webp'
  | 'heic'
  | 'svg'
  | 'tiff'
  | 'odt'
  | 'odg'
  | 'ods'
  | 'odp'
  | 'text'
  | 'rtf'
  | 'epub'
  | 'markdown'
  | 'udf'
  | 'ofd'
  | 'xps'
  | 'eml';

type ItemStatus = 'idle' | 'uploading' | 'processing' | 'completed' | 'failed';

interface QueueItem {
  id: string;
  file: File;
  ext: string;
  status: ItemStatus;
  rotation: number;
  error?: string;
  result?: PdfOutputResult;
}

interface ConvertToPdfWorkspaceProps {
  mode: ConverterMode;
  accept: string;
  acceptedLabel: string;
  allowMerge?: boolean;
  notice?: string;
}

const MAX_FILE_SIZE_BYTES = 35 * 1024 * 1024; // 35 MB safety limit

const IMAGE_MODES = new Set<ConverterMode>(['jpg', 'png', 'webp', 'heic', 'svg', 'tiff']);
const SHEET_MODES = new Set<ConverterMode>(['excel', 'xlsx', 'xls', 'ods']);
const SLIDE_MODES = new Set<ConverterMode>(['powerpoint', 'pptx', 'ppt', 'odp', 'odg']);
const BACKEND_NOTICE_MODES = new Set<ConverterMode>(['publisher', 'pub', 'doc', 'ppt', 'xls']);

function detectExt(name: string): string {
  return name.split('.').pop()?.toLowerCase() || 'unknown';
}

export function ConvertToPdfWorkspace({
  mode,
  accept,
  acceptedLabel,
  allowMerge = true,
  notice,
}: ConvertToPdfWorkspaceProps) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [overallStatus, setOverallStatus] = useState<ItemStatus>('idle');
  const [progressText, setProgressText] = useState('');
  const [mergeIntoOne, setMergeIntoOne] = useState(IMAGE_MODES.has(mode));
  const [mergedResult, setMergedResult] = useState<PdfOutputResult | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PdfOutputResult | null>(null);

  // Common layout options
  const [pageSize, setPageSize] = useState<PageSizeId>(IMAGE_MODES.has(mode) ? 'fit' : 'a4');
  const [orientation, setOrientation] = useState<OrientationId>(
    SLIDE_MODES.has(mode) || SHEET_MODES.has(mode) ? 'landscape' : 'portrait'
  );
  const [marginMm, setMarginMm] = useState<number>(IMAGE_MODES.has(mode) ? 6 : 16);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [svgScale, setSvgScale] = useState(2);

  // Spreadsheet options
  const [sheetList, setSheetList] = useState<SpreadsheetSheet[]>([]);
  const [selectedSheets, setSelectedSheets] = useState<string[]>([]);
  const [fitToPage, setFitToPage] = useState(true);
  const [scalePct, setScalePct] = useState(100);

  // EML options (non-inline attachments OFF by default)
  const [includeAttachments, setIncludeAttachments] = useState(false);

  // Text / Markdown direct input
  const [textContent, setTextContent] = useState(
    mode === 'markdown'
      ? `# QUANG TOOLBOX – Markdown to PDF\n\nWrite or upload **Markdown** with full **Vietnamese & Unicode** support (*Xin chào thế giới!*).\n\n## Features\n- Headings, lists, blockquotes & code blocks\n- Tables with crisp borders\n- Export directly to multi-page PDF\n\n| Format | Engine |\n| --- | --- |\n| Markdown | Browser-side |\n| Images | Canvas + jsPDF |\n\n\`\`\`ts\nconsole.log('Clean, fast PDF export');\n\`\`\`\n\n> Everything runs privately inside your browser.`
      : ''
  );
  const [fontChoice, setFontChoice] = useState<FontChoiceId>('sans');
  const [fontSizePt, setFontSizePt] = useState(11);
  const [docTheme, setDocTheme] = useState<DocThemeId>('modern');

  const mdTokens = useMemo(() => {
    if (mode !== 'markdown') return [];
    try {
      return marked.lexer(textContent || '', { gfm: true, breaks: true });
    } catch {
      return [];
    }
  }, [mode, textContent]);

  const handleFiles = async (files: File[]) => {
    setOverallStatus('uploading');
    const added: QueueItem[] = [];
    for (const file of files) {
      const ext = detectExt(file.name);
      if (file.size === 0) {
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          ext,
          status: 'failed',
          rotation: 0,
          error: 'File is empty (0 bytes).',
        });
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          ext,
          status: 'failed',
          rotation: 0,
          error: `File exceeds the ${formatBytes(MAX_FILE_SIZE_BYTES)} limit.`,
        });
        continue;
      }
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        ext,
        status: 'idle',
        rotation: 0,
      });

      // Pre-load text/markdown into editor for single upload
      if ((mode === 'text' || mode === 'markdown') && files.length === 1) {
        try {
          setTextContent(await file.text());
        } catch {
          // ignore
        }
      }

      // Pre-parse sheets for interactive sheet selector
      if (SHEET_MODES.has(mode) && files.length === 1) {
        try {
          const parsed = await parseSpreadsheetFile(file);
          setSheetList(parsed);
          setSelectedSheets(parsed.map((s) => s.name));
        } catch {
          setSheetList([]);
          setSelectedSheets([]);
        }
      }
    }
    setQueue((prev) => [...prev, ...added]);
    setMergedResult(null);
    setOverallStatus('idle');
  };

  const removeItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
    setMergedResult(null);
  };

  const rotateItem = (id: string) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, rotation: (item.rotation + 90) % 360 } : item
      )
    );
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= queue.length) return;
    setQueue((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setMergedResult(null);
  };

  const clearAll = () => {
    setQueue([]);
    setMergedResult(null);
    setSheetList([]);
    setSelectedSheets([]);
    setOverallStatus('idle');
    setProgressText('');
    if (mode === 'text') setTextContent('');
  };

  const convertSingleFile = async (item: QueueItem): Promise<PdfOutputResult> => {
    const f = item.file;
    const ext = item.ext;
    const docPageSize: Exclude<PageSizeId, 'fit'> = pageSize === 'fit' ? 'a4' : pageSize;

    // Route auto mode by extension
    const effective =
      mode === 'auto'
        ? ext === 'jpg' || ext === 'jpeg'
          ? 'jpg'
          : ext === 'png'
          ? 'png'
          : ext === 'webp'
          ? 'webp'
          : ext === 'heic' || ext === 'heif'
          ? 'heic'
          : ext === 'svg'
          ? 'svg'
          : ext === 'tif' || ext === 'tiff'
          ? 'tiff'
          : ext === 'docx'
          ? 'docx'
          : ext === 'doc'
          ? 'doc'
          : ext === 'pptx'
          ? 'pptx'
          : ext === 'ppt'
          ? 'ppt'
          : ext === 'xlsx' || ext === 'xls'
          ? 'xlsx'
          : ext === 'ods'
          ? 'ods'
          : ext === 'odt'
          ? 'odt'
          : ext === 'odp'
          ? 'odp'
          : ext === 'odg'
          ? 'odg'
          : ext === 'rtf'
          ? 'rtf'
          : ext === 'epub'
          ? 'epub'
          : ext === 'md' || ext === 'markdown'
          ? 'markdown'
          : ext === 'txt' || ext === 'log' || ext === 'csv'
          ? 'text'
          : ext === 'eml'
          ? 'eml'
          : ext === 'xps' || ext === 'oxps'
          ? 'xps'
          : ext === 'ofd'
          ? 'ofd'
          : ext === 'udf'
          ? 'udf'
          : ext === 'pub'
          ? 'pub'
          : 'unsupported'
        : mode;

    switch (effective) {
      case 'jpg':
      case 'png':
      case 'webp':
        return convertRasterImageToPdf(f, {
          pageSize,
          orientation,
          marginMm,
          bgColor,
          rotation: item.rotation,
        });
      case 'svg':
        return convertSvgToPdf(f, {
          pageSize,
          orientation,
          marginMm,
          bgColor,
          scale: svgScale,
        });
      case 'tiff':
        return convertTiffToPdf(f, { pageSize, orientation, marginMm, bgColor });
      case 'heic':
        return convertHeicToPdf(f, { pageSize, orientation, marginMm, bgColor });
      case 'text':
        return convertTextToPdf(await f.text(), f.name, {
          pageSize: docPageSize,
          orientation,
          marginMm,
          fontSizePt,
          font: fontChoice,
        });
      case 'markdown':
        return convertMarkdownToPdf(await f.text(), f.name, {
          pageSize: docPageSize,
          orientation,
          theme: docTheme,
          fontSizePt,
        });
      case 'word':
      case 'docx':
      case 'doc':
        return convertDocxToPdf(f, { pageSize: docPageSize, orientation });
      case 'excel':
      case 'xlsx':
      case 'xls':
      case 'ods':
        return convertSpreadsheetToPdf(f, {
          selectedSheets: selectedSheets.length > 0 ? selectedSheets : undefined,
          orientation,
          pageSize: docPageSize,
          fitToPage,
          scalePct,
        });
      case 'powerpoint':
      case 'pptx':
      case 'ppt':
        return convertPptxToPdf(f, { pageSize: docPageSize, orientation });
      case 'odt':
        return convertOdtToPdf(f, { pageSize: docPageSize, orientation });
      case 'odp':
      case 'odg':
        return convertOdpOrOdgToPdf(f, { pageSize: docPageSize, orientation });
      case 'rtf':
        return convertRtfToPdf(f, { pageSize: docPageSize, orientation });
      case 'epub':
        return convertEpubToPdf(f, { pageSize: docPageSize, orientation });
      case 'eml':
        return convertEmlToPdf(f, { includeAttachments, pageSize: docPageSize });
      case 'xps':
        return convertXpsToPdf(f);
      case 'ofd':
        return convertOfdToPdf(f);
      case 'udf':
        return convertUdfToPdf(f);
      case 'publisher':
      case 'pub':
        return convertPublisherToPdf(f);
      default:
        throw new Error(`Unsupported file extension ".${ext}". Please choose a supported document or image format.`);
    }
  };

  const runConversion = async () => {
    setBusy(true);
    setOverallStatus('processing');
    setMergedResult(null);

    try {
      // Direct text / markdown conversion when editor has content and queue is empty
      if ((mode === 'text' || mode === 'markdown') && queue.length === 0) {
        if (!textContent.trim()) {
          setOverallStatus('failed');
          setProgressText('Please enter content or upload a file first.');
          setBusy(false);
          return;
        }
        setProgressText('Generating PDF...');
        const docPageSize: Exclude<PageSizeId, 'fit'> = pageSize === 'fit' ? 'a4' : pageSize;
        const res =
          mode === 'markdown'
            ? await convertMarkdownToPdf(textContent, 'markdown-document.pdf', {
                pageSize: docPageSize,
                orientation,
                theme: docTheme,
                fontSizePt,
              })
            : await convertTextToPdf(textContent, 'text-document.pdf', {
                pageSize: docPageSize,
                orientation,
                marginMm,
                fontSizePt,
                font: fontChoice,
              });
        setMergedResult(res);
        setOverallStatus('completed');
        setProgressText('PDF ready to preview and download.');
        setBusy(false);
        return;
      }

      if (queue.length === 0) {
        setOverallStatus('idle');
        setBusy(false);
        return;
      }

      const succeeded: PdfOutputResult[] = [];
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        if (item.error && item.status === 'failed' && !item.result && item.file.size > MAX_FILE_SIZE_BYTES) {
          continue;
        }
        setProgressText(`Processing ${i + 1} of ${queue.length}: ${item.file.name}...`);
        setQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, status: 'processing', error: undefined } : q))
        );
        try {
          const out = await convertSingleFile(item);
          succeeded.push(out);
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'completed', result: out } : q))
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Conversion failed for this file.';
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: 'failed', error: msg } : q))
          );
        }
      }

      if (allowMerge && mergeIntoOne && succeeded.length > 1) {
        setProgressText('Merging converted PDFs into a single document...');
        try {
          const merged = await mergePdfBlobs(succeeded, `${mode}-merged.pdf`);
          setMergedResult(merged);
        } catch {
          // Keep individual files even if merge fails
        }
      }

      if (succeeded.length === queue.length && succeeded.length > 0) {
        setOverallStatus('completed');
        setProgressText(`Completed ${succeeded.length} ${succeeded.length === 1 ? 'file' : 'files'}.`);
      } else if (succeeded.length > 0) {
        setOverallStatus('completed');
        setProgressText(`Completed ${succeeded.length} of ${queue.length} files (some files reported errors).`);
      } else {
        setOverallStatus('failed');
        setProgressText('No valid PDF files could be created from the selected input.');
      }
    } finally {
      setBusy(false);
    }
  };

  const statusBadge = (st: ItemStatus) => {
    switch (st) {
      case 'uploading':
        return <span className="text-xs font-medium text-sky-700 dark:text-sky-400">Uploading</span>;
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Processing
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
            <AlertCircle className="w-3.5 h-3.5" /> Failed
          </span>
        );
      default:
        return <span className="text-xs font-medium text-slate-500">Idle</span>;
    }
  };

  return (
    <div className="space-y-6">
      {(notice || BACKEND_NOTICE_MODES.has(mode)) && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed">
            {notice ||
              'Legacy binary formats (.doc, .xls BIFF8, .ppt, .pub) require a server-side LibreOffice (libmspub) backend, which is not installed in this browser-only runtime. Modern XML formats (.docx, .xlsx, .pptx, .odt, .ods, .odp) convert locally. Uploaded files are validated by binary signature and never falsely renamed.'}
          </p>
        </div>
      )}

      {/* Upload dropzone */}
      <FileDropzone
        accept={accept}
        multiple={mode !== 'eml'}
        disabled={busy}
        label={`Drop ${acceptedLabel} files here or click to select`}
        hint={`Max ${formatBytes(MAX_FILE_SIZE_BYTES)} per file · Files stay private inside your browser`}
        onFiles={handleFiles}
      />

      {/* Direct Text / Markdown Editors */}
      {(mode === 'text' || mode === 'markdown') && (
        <div className={`grid grid-cols-1 ${mode === 'markdown' ? 'lg:grid-cols-2' : ''} gap-4`}>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              {mode === 'markdown' ? 'Markdown Editor' : 'Text Input (Unicode & Vietnamese supported)'}
            </label>
            <textarea
              rows={mode === 'markdown' ? 12 : 9}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder={
                mode === 'markdown'
                  ? '# Heading\n\nWrite Markdown content here...'
                  : 'Type or paste text here (supports Tiếng Việt & Unicode)...'
              }
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {mode === 'markdown' && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Safe Live Preview
              </div>
              <div className="h-[296px] overflow-auto p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2.5 text-sm">
                {mdTokens.length === 0 ? (
                  <p className="text-slate-400 italic">Start typing Markdown to preview...</p>
                ) : (
                  mdTokens.map((tok, i) => {
                    if (tok.type === 'heading') {
                      const cls =
                        tok.depth === 1
                          ? 'text-xl font-bold text-slate-900 dark:text-white'
                          : tok.depth === 2
                          ? 'text-lg font-semibold text-slate-800 dark:text-slate-100'
                          : 'text-base font-semibold text-slate-700 dark:text-slate-200';
                      return (
                        <div key={i} className={cls}>
                          {tok.text}
                        </div>
                      );
                    }
                    if (tok.type === 'paragraph') {
                      return (
                        <p key={i} className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          {tok.text}
                        </p>
                      );
                    }
                    if (tok.type === 'code') {
                      return (
                        <pre key={i} className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono overflow-x-auto">
                          {tok.text}
                        </pre>
                      );
                    }
                    if (tok.type === 'blockquote') {
                      return (
                        <blockquote key={i} className="border-l-4 border-sky-600 pl-3 italic text-slate-600 dark:text-slate-400">
                          {tok.text}
                        </blockquote>
                      );
                    }
                    if (tok.type === 'list') {
                      return (
                        <ul key={i} className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                          {tok.items.map((it: { text: string }, j: number) => (
                            <li key={j}>{it.text}</li>
                          ))}
                        </ul>
                      );
                    }
                    if (tok.type === 'table') {
                      return (
                        <div key={i} className="overflow-x-auto">
                          <table className="w-full text-xs border-collapse border border-slate-300 dark:border-slate-700">
                            <thead className="bg-slate-100 dark:bg-slate-800">
                              <tr>
                                {tok.header.map((h: { text: string }, j: number) => (
                                  <th key={j} className="border border-slate-300 dark:border-slate-700 px-2 py-1 text-left font-semibold">
                                    {h.text}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {tok.rows.map((r: { text: string }[], rj: number) => (
                                <tr key={rj}>
                                  {r.map((c, cj) => (
                                    <td key={cj} className="border border-slate-300 dark:border-slate-700 px-2 py-1">
                                      {c.text}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }
                    return null;
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tailored Settings Bar */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {!['xps', 'ofd', 'udf', 'publisher', 'pub'].includes(mode) && (
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Page Size
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as PageSizeId)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                {IMAGE_MODES.has(mode) && <option value="fit">Fit to Image</option>}
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
                <option value="legal">Legal</option>
              </select>
            </label>
          )}

          {!['eml', 'xps', 'ofd', 'udf', 'publisher', 'pub'].includes(mode) && (
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Orientation
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as OrientationId)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
          )}

          {(IMAGE_MODES.has(mode) || mode === 'text') && (
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Margin ({marginMm}mm)
              <input
                type="range"
                min={0}
                max={30}
                value={marginMm}
                onChange={(e) => setMarginMm(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-blue-500 mt-2"
              />
            </label>
          )}

          {IMAGE_MODES.has(mode) && (
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Background Color
              <input
                type="color"
                value={bgColor}
                onChange={(e) => setBgColor(e.target.value)}
                className="w-full h-9 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
              />
            </label>
          )}

          {mode === 'svg' && (
            <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              Render Scale ({svgScale}×)
              <select
                value={svgScale}
                onChange={(e) => setSvgScale(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value={1}>1× Standard</option>
                <option value={2}>2× Crisp</option>
                <option value={4}>4× High DPI</option>
              </select>
            </label>
          )}

          {mode === 'text' && (
            <>
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                Font Family
                <select
                  value={fontChoice}
                  onChange={(e) => setFontChoice(e.target.value as FontChoiceId)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="sans">Sans-Serif</option>
                  <option value="serif">Serif</option>
                  <option value="mono">Monospace</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                Font Size ({fontSizePt}pt)
                <input
                  type="range"
                  min={8}
                  max={20}
                  value={fontSizePt}
                  onChange={(e) => setFontSizePt(Number(e.target.value))}
                  className="w-full accent-slate-900 dark:accent-blue-500 mt-2"
                />
              </label>
            </>
          )}

          {mode === 'markdown' && (
            <>
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                Theme
                <select
                  value={docTheme}
                  onChange={(e) => setDocTheme(e.target.value as DocThemeId)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="modern">Modern</option>
                  <option value="classic">Classic</option>
                  <option value="compact">Compact</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                Font Size ({fontSizePt}pt)
                <input
                  type="range"
                  min={9}
                  max={16}
                  value={fontSizePt}
                  onChange={(e) => setFontSizePt(Number(e.target.value))}
                  className="w-full accent-slate-900 dark:accent-blue-500 mt-2"
                />
              </label>
            </>
          )}

          {SHEET_MODES.has(mode) && (
            <>
              <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                Zoom Scale ({scalePct}%)
                <input
                  type="range"
                  min={50}
                  max={140}
                  value={scalePct}
                  onChange={(e) => setScalePct(Number(e.target.value))}
                  className="w-full accent-slate-900 dark:accent-blue-500 mt-2"
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fitToPage}
                  onChange={(e) => setFitToPage(e.target.checked)}
                />
                Fit columns to page
              </label>
            </>
          )}
        </div>

        {SHEET_MODES.has(mode) && sheetList.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Select Sheets to Convert
            </span>
            <div className="flex flex-wrap gap-3">
              {sheetList.map((s) => {
                const checked = selectedSheets.includes(s.name);
                return (
                  <label key={s.name} className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedSheets((prev) =>
                          checked ? prev.filter((n) => n !== s.name) : [...prev, s.name]
                        )
                      }
                    />
                    {s.name} ({s.rows.length} rows)
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'eml' && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAttachments}
              onChange={(e) => setIncludeAttachments(e.target.checked)}
            />
            Include attached images (off by default for privacy & safety)
          </label>
        )}

        {allowMerge && queue.length > 1 && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={mergeIntoOne}
              onChange={(e) => setMergeIntoOne(e.target.checked)}
            />
            <Layers className="w-3.5 h-3.5" />
            Merge all converted files into a single PDF
          </label>
        )}
      </div>

      {/* File Queue */}
      {queue.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 tabular-nums">
              Selected Files ({queue.length})
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={clearAll}
              className="text-xs font-medium text-rose-600 hover:underline disabled:opacity-40 cursor-pointer"
            >
              Clear All
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {queue.map((item, idx) => (
              <div key={item.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate max-w-xs sm:max-w-md">
                      {item.file.name}
                    </span>
                    <span className="text-[11px] uppercase font-mono text-slate-500 dark:text-slate-400">
                      {item.ext} · {formatBytes(item.file.size)}
                    </span>
                    {statusBadge(item.status)}
                  </div>
                  {item.error && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">{item.error}</p>
                  )}
                  {item.result && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                      Output: {item.result.filename} · {item.result.pageCount} {item.result.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(item.result.sizeBytes)}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {IMAGE_MODES.has(mode) && !['svg', 'tiff', 'heic'].includes(mode) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => rotateItem(item.id)}
                      title="Rotate 90°"
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" /> {item.rotation}°
                    </button>
                  )}
                  {queue.length > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === queue.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  {item.result && (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewTarget(item.result!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBlob(item.result!.filename, item.result!.blob)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeItem(item.id)}
                    className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 disabled:opacity-35 cursor-pointer"
                    title="Remove file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Primary action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          {progressText ? <span>{progressText}</span> : <span>Status: {statusBadge(overallStatus)}</span>}
        </div>
        <div className="flex items-center gap-2">
          {(queue.length > 0 || mergedResult) && (
            <button
              type="button"
              disabled={busy}
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Convert Another File
            </button>
          )}
          <button
            type="button"
            disabled={busy || (queue.length === 0 && mode !== 'text' && mode !== 'markdown')}
            onClick={runConversion}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileOutput className="w-4 h-4" />}
            {busy ? 'Converting...' : 'Convert to PDF'}
          </button>
        </div>
      </div>

      {/* Merged / Direct Result Card */}
      {mergedResult && (
        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {mergedResult.filename}
            </div>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 tabular-nums mt-0.5">
              {mergedResult.pageCount} {mergedResult.pageCount === 1 ? 'page' : 'pages'} · {formatBytes(mergedResult.sizeBytes)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewTarget(mergedResult)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs font-medium text-emerald-900 dark:text-emerald-200 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" /> Preview PDF
            </button>
            <button
              type="button"
              onClick={() => downloadBlob(mergedResult.filename, mergedResult.blob)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download PDF
            </button>
          </div>
        </div>
      )}

      <PdfPreviewModal result={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}
