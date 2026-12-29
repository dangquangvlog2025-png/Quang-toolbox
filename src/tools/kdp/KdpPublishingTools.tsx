import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { PDFDocument } from 'pdf-lib';
import {
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  KDP_CONSTANTS,
  KDP_PAPER_TYPES,
  KDP_TRIM_SIZES,
  calcCoverDimensions,
  inToPt,
  type KdpBookFormat,
  type KdpPaperTypeId,
} from '../../data/kdpSpecs';
import {
  getStudioProject,
  setStudioCoverArtwork,
  subscribeStudioProject,
  updateStudioProject,
} from '../../utils/kdpStudioStore';
import {
  KDP_GENRE_PRESETS,
  analyzeKdpKeywords,
  formatMetadataToKdpHtml,
  generateGenreMetadataTemplate,
  sanitizeKdpPreviewHtml,
  type KeywordSlotInput,
} from '../../utils/kdpPublishingHelpers';
import { copyToClipboard, downloadBlob, downloadDataUrl, downloadTextFile } from '../../utils/browser';
import {
  KdpComplianceNotice,
  KdpCopyrightAttestation,
  KdpError,
  KdpNextStepLink,
  KdpStatGrid,
  KdpWarning,
  kdpInputClass,
  kdpLabelClass,
  kdpTextareaClass,
} from '../../components/kdp/KdpPrimitives';

// ============================================================================
// 25. KDP BOOK COVER DESIGNER
// ============================================================================

type CoverDecor = 'band' | 'frame' | 'badge' | 'minimal';
type CoverFont = 'Georgia, serif' | 'system-ui, sans-serif' | '"Courier New", monospace';

export function KdpBookCoverDesignerTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [format, setFormat] = useState<KdpBookFormat>(studio.format);
  const [paperType, setPaperType] = useState<KdpPaperTypeId>(studio.paperType);
  const [trimW, setTrimW] = useState(studio.trimWidthIn);
  const [trimH, setTrimH] = useState(studio.trimHeightIn);
  const [pageCount, setPageCount] = useState(studio.pageCount);

  const [title, setTitle] = useState(studio.bookTitle || 'Mindful Botanical Coloring');
  const [subtitle, setSubtitle] = useState(studio.subtitle || 'A Relaxing Collection for Creative Minds');
  const [author, setAuthor] = useState(studio.author || 'A. N. Author');
  const [backBlurb, setBackBlurb] = useState(
    'Discover calm and focus with hand-crafted pages designed for pencils, markers, and clean print-ready typography.'
  );

  const [bgStart, setBgStart] = useState('#0f172a');
  const [bgEnd, setBgEnd] = useState('#1e3a8a');
  const [accentColor, setAccentColor] = useState('#f59e0b');
  const [textColor, setTextColor] = useState('#ffffff');
  const [decor, setDecor] = useState<CoverDecor>('band');
  const [fontFamily, setFontFamily] = useState<CoverFont>('Georgia, serif');
  const [titleScale, setTitleScale] = useState(1);
  const [showGuides, setShowGuides] = useState(true);
  const [viewMode, setViewMode] = useState<'flat' | 'mockup'>('flat');
  const [attested, setAttested] = useState(true);
  const [uploadedArt, setUploadedArt] = useState<HTMLImageElement | null>(null);
  const [uploadedArtUrl, setUploadedArtUrl] = useState<string>('');
  const [artTick, setArtTick] = useState(0);
  const [error, setError] = useState('');
  const [sentNote, setSentNote] = useState('');
  const [busy, setBusy] = useState(false);

  const flatCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const paperSpec = KDP_PAPER_TYPES[paperType];
  const minPages = format === 'hardcover' ? paperSpec.minPagesHardcover : paperSpec.minPagesPaperback;
  const maxPages = format === 'hardcover' ? paperSpec.maxPagesHardcover : paperSpec.maxPagesPaperback;
  const safePageCount = Math.max(minPages, Math.min(maxPages, Number.isFinite(pageCount) ? Math.round(pageCount) : minPages));

  const dims = calcCoverDimensions({
    trimWidthIn: trimW,
    trimHeightIn: trimH,
    pageCount: safePageCount,
    paperType,
    format,
  });

  const supportedTrims = useMemo(
    () => KDP_TRIM_SIZES.filter((t) => t.formats.includes(format)),
    [format]
  );

  const syncFromStudio = () => {
    const p = getStudioProject();
    setFormat(p.format);
    setPaperType(p.paperType);
    const validForFmt = KDP_TRIM_SIZES.filter((t) => t.formats.includes(p.format));
    const matching = validForFmt.find((t) => `${t.widthIn}x${t.heightIn}` === `${p.trimWidthIn}x${p.trimHeightIn}`);
    if (matching) {
      setTrimW(matching.widthIn);
      setTrimH(matching.heightIn);
    } else if (validForFmt.length > 0) {
      const fallback = validForFmt.find((t) => t.id === '6x9') || validForFmt[0];
      setTrimW(fallback.widthIn);
      setTrimH(fallback.heightIn);
    }
    setPageCount(p.pageCount);
    if (p.bookTitle) setTitle(p.bookTitle);
    if (p.subtitle) setSubtitle(p.subtitle);
    if (p.author) setAuthor(p.author);
    setSentNote('Loaded dimensions and metadata from Studio Project.');
    setTimeout(() => setSentNote(''), 3000);
  };

  const handleFormatChange = (nextFmt: KdpBookFormat) => {
    setFormat(nextFmt);
    const supported = KDP_TRIM_SIZES.filter((t) => t.formats.includes(nextFmt));
    if (!supported.some((t) => t.widthIn === trimW && t.heightIn === trimH) && supported.length > 0) {
      const fallback = supported.find((t) => t.id === '6x9') || supported[0];
      setTrimW(fallback.widthIn);
      setTrimH(fallback.heightIn);
    }
  };

  const handleArtUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (!attested) {
      setError('Confirm copyright attestation before uploading cover artwork.');
      e.target.value = '';
      return;
    }
    const f = e.target.files?.[0];
    if (!f) return;
    setError('');
    const reader = new FileReader();
    reader.onerror = () => setError('Could not read the selected image file.');
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onerror = () => setError('Unsupported or corrupted image format.');
      img.onload = () => {
        setUploadedArt(img);
        setUploadedArtUrl(src);
        setArtTick((t) => t + 1);
      };
      img.src = src;
    };
    reader.readAsDataURL(f);
    e.target.value = '';
  };

  const renderCoverCanvas = (dpi: number, includeGuides: boolean): HTMLCanvasElement => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(dims.fullWidthIn * dpi);
    canvas.height = Math.round(dims.fullHeightIn * dpi);
    const ctx = canvas.getContext('2d')!;

    const bleedX = dims.bleedOrWrapSideIn * dpi;
    const bleedY = dims.bleedOrWrapTopBottomIn * dpi;
    const panelW = trimW * dpi;
    const panelH = trimH * dpi;
    const spineW = dims.spineWidthIn * dpi;
    const frontX = bleedX + panelW + spineW;

    // Full cover gradient background
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, bgStart);
    grad.addColorStop(1, bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Optional uploaded artwork on front cover
    if (uploadedArt) {
      const imgBoxW = panelW * 0.72;
      const imgBoxH = panelH * 0.42;
      const sc = Math.min(imgBoxW / uploadedArt.naturalWidth, imgBoxH / uploadedArt.naturalHeight);
      const dw = uploadedArt.naturalWidth * sc;
      const dh = uploadedArt.naturalHeight * sc;
      ctx.drawImage(uploadedArt, frontX + (panelW - dw) / 2, bleedY + panelH * 0.36, dw, dh);
    }

    // Decorative graphic layers
    ctx.strokeStyle = accentColor;
    ctx.fillStyle = accentColor;
    if (decor === 'band') {
      ctx.fillRect(bleedX, bleedY + panelH * 0.28, panelW * 2 + spineW, panelH * 0.045);
    } else if (decor === 'frame') {
      const pad = 0.35 * dpi;
      ctx.lineWidth = Math.max(2, dpi * 0.03);
      ctx.strokeRect(frontX + pad, bleedY + pad, panelW - pad * 2, panelH - pad * 2);
      ctx.strokeRect(bleedX + pad, bleedY + pad, panelW - pad * 2, panelH - pad * 2);
    } else if (decor === 'badge') {
      ctx.beginPath();
      ctx.arc(frontX + panelW * 0.82, bleedY + panelH * 0.16, panelW * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold ${Math.round(dpi * 0.15)}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText('EDITION', frontX + panelW * 0.82, bleedY + panelH * 0.17);
    }

    // Front Cover Text
    const wrapText = (text: string, cx: number, startY: number, maxW: number, lineH: number, fontSize: number, bold = true) => {
      ctx.font = `${bold ? 'bold ' : ''}${fontSize}px ${fontFamily}`;
      ctx.textAlign = 'center';
      const words = text.split(/\s+/);
      let line = '';
      let y = startY;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, cx, y);
          line = word;
          y += lineH;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, cx, y);
      return y;
    };

    ctx.fillStyle = textColor;
    const tSize = Math.round(dpi * 0.44 * titleScale);
    const titleBottom = wrapText(title, frontX + panelW / 2, bleedY + panelH * 0.18, panelW * 0.82, tSize * 1.18, tSize, true);

    if (subtitle) {
      ctx.fillStyle = accentColor;
      const subSize = Math.round(dpi * 0.2 * titleScale);
      wrapText(subtitle, frontX + panelW / 2, titleBottom + subSize * 1.7, panelW * 0.78, subSize * 1.25, subSize, false);
    }

    ctx.fillStyle = textColor;
    const authSize = Math.round(dpi * 0.22);
    wrapText(author, frontX + panelW / 2, bleedY + panelH * 0.89, panelW * 0.8, authSize * 1.2, authSize, true);

    // Back Cover Blurb
    ctx.fillStyle = textColor;
    const blurbSize = Math.round(dpi * 0.16);
    wrapText(backBlurb, bleedX + panelW / 2, bleedY + panelH * 0.25, panelW * 0.75, blurbSize * 1.45, blurbSize, false);

    // Spine Typography (only if >= 79 pages)
    if (dims.spineTextAllowed && title.trim()) {
      ctx.save();
      ctx.translate(bleedX + panelW + spineW / 2, bleedY + panelH / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = textColor;
      const spFont = Math.min(Math.round(spineW * 0.55), Math.round(dpi * 0.19));
      ctx.font = `bold ${spFont}px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${title}  —  ${author}`.slice(0, 56), 0, 0);
      ctx.restore();
    }

    // Back-cover white barcode clearance rectangle (user obtains ISBN from KDP/Bowker)
    const bx = bleedX + panelW - (KDP_CONSTANTS.barcodeWidthIn + KDP_CONSTANTS.barcodeSafeOffsetIn) * dpi;
    const by = bleedY + panelH - (KDP_CONSTANTS.barcodeHeightIn + KDP_CONSTANTS.barcodeSafeOffsetIn) * dpi;
    const bw = KDP_CONSTANTS.barcodeWidthIn * dpi;
    const bh = KDP_CONSTANTS.barcodeHeightIn * dpi;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, bw, bh);

    if (includeGuides) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = Math.max(1.5, dpi * 0.015);
      ctx.strokeRect(bleedX, bleedY, panelW * 2 + spineW, panelH);
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.85)';
      ctx.beginPath();
      ctx.moveTo(bleedX + panelW, 0);
      ctx.lineTo(bleedX + panelW, canvas.height);
      ctx.moveTo(frontX, 0);
      ctx.lineTo(frontX, canvas.height);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#d97706';
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#92400e';
      ctx.font = `bold ${Math.round(dpi * 0.11)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('ISBN BARCODE ZONE', bx + bw / 2, by + bh / 2);
    }

    return canvas;
  };

  useEffect(() => {
    const c = renderCoverCanvas(110, showGuides);
    const t = flatCanvasRef.current;
    if (!t) return;
    t.width = c.width;
    t.height = c.height;
    t.getContext('2d')?.drawImage(c, 0, 0);
  }, [format, paperType, trimW, trimH, safePageCount, title, subtitle, author, backBlurb, bgStart, bgEnd, accentColor, textColor, decor, fontFamily, titleScale, showGuides, artTick]);

  const persistCoverToStudio = (previewDpi = 160) => {
    const clean = renderCoverCanvas(previewDpi, false);
    setStudioCoverArtwork(clean.toDataURL('image/png'));
    updateStudioProject({
      bookTitle: title,
      subtitle,
      author,
      format,
      paperType,
      trimWidthIn: trimW,
      trimHeightIn: trimH,
      pageCount: safePageCount,
      spineWidthIn: Number(dims.spineWidthIn.toFixed(4)),
      coverFullWidthIn: Number(dims.fullWidthIn.toFixed(4)),
      coverFullHeightIn: Number(dims.fullHeightIn.toFixed(4)),
      coverReady: true,
    });
  };

  const export300Png = () => {
    const c = renderCoverCanvas(300, false);
    persistCoverToStudio(160);
    downloadDataUrl(`kdp-cover-${trimW}x${trimH}-300dpi.png`, c.toDataURL('image/png'));
    setSentNote('Exported 300 DPI PNG artwork and marked Cover Ready in Studio.');
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      const c = renderCoverCanvas(300, false);
      const res = await fetch(c.toDataURL('image/jpeg', 0.96));
      const jpgBytes = await res.arrayBuffer();
      const pdf = await PDFDocument.create();
      const wPt = inToPt(dims.fullWidthIn);
      const hPt = inToPt(dims.fullHeightIn);
      const page = pdf.addPage([wPt, hPt]);
      const img = await pdf.embedJpg(jpgBytes);
      page.drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
      const bytes = await pdf.save();
      persistCoverToStudio(160);
      downloadBlob(`kdp-full-cover-${trimW}x${trimH}-${safePageCount}p.pdf`, new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      setSentNote('Exported 300 DPI Full Cover PDF and synced to Book Previewer.');
    } finally {
      setBusy(false);
    }
  };

  const sendToPreviewer = () => {
    persistCoverToStudio(160);
    setSentNote('Cover saved to Studio Project & sent to KDP Book Previewer.');
    setTimeout(() => setSentNote(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Wrap canvas dimensions stay synced with spine width ({dims.spineWidthIn.toFixed(3)}&quot;) and {format === 'hardcover' ? 'hardcover wrap' : 'bleed'}.
        </p>
        <button
          type="button"
          onClick={syncFromStudio}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Sync Studio Cover Size
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="cd-trim" className={kdpLabelClass}>Trim Size</label>
              <select
                id="cd-trim"
                value={`${trimW}x${trimH}`}
                onChange={(e) => {
                  const f = supportedTrims.find((t) => `${t.widthIn}x${t.heightIn}` === e.target.value);
                  if (f) { setTrimW(f.widthIn); setTrimH(f.heightIn); }
                }}
                className={kdpInputClass}
              >
                {supportedTrims.map((t) => <option key={t.id} value={`${t.widthIn}x${t.heightIn}`}>{t.label}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="cd-pages" className={kdpLabelClass}>Page Count ({minPages}–{maxPages})</label>
              <input id="cd-pages" type="number" min={minPages} max={maxPages} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value) || minPages)} className={`${kdpInputClass} font-mono`} />
            </div>
            <div className="space-y-1">
              <label htmlFor="cd-fmt" className={kdpLabelClass}>Format</label>
              <select id="cd-fmt" value={format} onChange={(e) => handleFormatChange(e.target.value as KdpBookFormat)} className={kdpInputClass}>
                <option value="paperback">Paperback</option>
                <option value="hardcover">Hardcover</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="cd-paper" className={kdpLabelClass}>Paper Stock</label>
              <select id="cd-paper" value={paperType} onChange={(e) => setPaperType(e.target.value as KdpPaperTypeId)} className={kdpInputClass}>
                {Object.values(KDP_PAPER_TYPES).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <input type="text" aria-label="Front Cover Title" placeholder="Front Cover Title" value={title} onChange={(e) => setTitle(e.target.value)} className={kdpInputClass} />
            <input type="text" aria-label="Subtitle" placeholder="Subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={kdpInputClass} />
            <input type="text" aria-label="Author Name" placeholder="Author Name" value={author} onChange={(e) => setAuthor(e.target.value)} className={kdpInputClass} />
            <textarea rows={2} aria-label="Back cover blurb" placeholder="Back cover blurb..." value={backBlurb} onChange={(e) => setBackBlurb(e.target.value)} className={kdpTextareaClass} />
          </div>

          <KdpCopyrightAttestation checked={attested} onChange={setAttested} />

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              <Upload className="w-3.5 h-3.5" /> Upload Cover Image
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleArtUpload} className="hidden" />
            </label>
            {uploadedArt && (
              <button
                type="button"
                onClick={() => {
                  setUploadedArt(null);
                  setUploadedArtUrl('');
                  setArtTick((t) => t + 1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-rose-200 text-rose-600 text-xs font-medium cursor-pointer hover:bg-rose-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove Art
              </button>
            )}
            <select aria-label="Decorative style" value={decor} onChange={(e) => setDecor(e.target.value as CoverDecor)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="band">Accent Ribbon Band</option>
              <option value="frame">Double Border Frame</option>
              <option value="badge">Corner Edition Seal</option>
              <option value="minimal">Clean Minimal</option>
            </select>
            <select aria-label="Cover font" value={fontFamily} onChange={(e) => setFontFamily(e.target.value as CoverFont)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
              <option value="Georgia, serif">Classic Serif</option>
              <option value="system-ui, sans-serif">Modern Sans</option>
              <option value='"Courier New", monospace'>Editorial Mono</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="text-[11px] font-medium">Top BG<input type="color" value={bgStart} onChange={(e) => setBgStart(e.target.value)} className="w-full h-8 rounded cursor-pointer mt-1" /></label>
            <label className="text-[11px] font-medium">Bot BG<input type="color" value={bgEnd} onChange={(e) => setBgEnd(e.target.value)} className="w-full h-8 rounded cursor-pointer mt-1" /></label>
            <label className="text-[11px] font-medium">Accent<input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="w-full h-8 rounded cursor-pointer mt-1" /></label>
            <label className="text-[11px] font-medium">Text<input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-full h-8 rounded cursor-pointer mt-1" /></label>
          </div>

          <div className="space-y-1">
            <label htmlFor="cd-scale" className={kdpLabelClass}>Title Typography Scale ({Math.round(titleScale * 100)}%)</label>
            <input id="cd-scale" type="range" min={0.65} max={1.4} step={0.05} value={titleScale} onChange={(e) => setTitleScale(Number(e.target.value))} className="w-full accent-slate-900 dark:accent-blue-500" />
          </div>

          {!dims.spineTextAllowed && (
            <KdpWarning>Spine text is automatically omitted because {safePageCount} pages is below KDP&apos;s 79-page minimum for spine typography.</KdpWarning>
          )}
          {error && <KdpError message={error} />}

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={export300Png} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
              <Download className="w-3.5 h-3.5" /> 300 DPI PNG
            </button>
            <button type="button" disabled={busy} onClick={exportPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-medium disabled:opacity-50 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> {busy ? 'Rendering 300 DPI PDF...' : 'Export Print Cover PDF'}
            </button>
            <button type="button" onClick={sendToPreviewer} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-medium cursor-pointer">
              <Send className="w-3.5 h-3.5" /> Send to Book Previewer
            </button>
          </div>
          {sentNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{sentNote}</p>}
          <KdpNextStepLink label="Inspect Cover + Interior in Previewer" to="/tool/kdp-book-previewer" onSaveBeforeNavigate={() => persistCoverToStudio(160)} />
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-900 text-xs">
              <button type="button" onClick={() => setViewMode('flat')} className={`px-3 py-1 rounded cursor-pointer ${viewMode === 'flat' ? 'bg-slate-900 dark:bg-blue-600 text-white' : ''}`}>Flat Print Wrap</button>
              <button type="button" onClick={() => setViewMode('mockup')} className={`px-3 py-1 rounded cursor-pointer ${viewMode === 'mockup' ? 'bg-slate-900 dark:bg-blue-600 text-white' : ''}`}>3D Book Mockup</button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} className="w-3.5 h-3.5 accent-slate-900 dark:accent-blue-500" />
              Show Bleed, Spine &amp; Barcode Guides
            </label>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center min-h-[420px]">
            {viewMode === 'flat' ? (
              <canvas ref={flatCanvasRef} className="max-w-full h-auto shadow-lg" />
            ) : (
              <div className="py-6 flex items-center justify-center" style={{ perspective: '1100px' }}>
                <div
                  className="relative w-[240px] sm:w-[270px] rounded-r-md shadow-2xl border border-black/20 flex flex-col justify-between p-6 text-center transition-transform overflow-hidden"
                  style={{
                    aspectRatio: `${trimW}/${trimH}`,
                    background: `linear-gradient(145deg, ${bgStart}, ${bgEnd})`,
                    color: textColor,
                    fontFamily,
                    transform: 'rotateY(-18deg)',
                    boxShadow: '-16px 14px 28px rgba(0,0,0,0.35), inset 10px 0 18px rgba(255,255,255,0.12)',
                  }}
                >
                  <div className="pt-2 space-y-1.5 z-10">
                    <div className="text-xl font-bold leading-tight">{title}</div>
                    {subtitle && <div className="text-xs opacity-90" style={{ color: accentColor }}>{subtitle}</div>}
                  </div>
                  {uploadedArtUrl && (
                    <div className="my-2 flex-1 flex items-center justify-center overflow-hidden">
                      <img src={uploadedArtUrl} alt="Cover art preview" className="max-h-full max-w-full object-contain rounded" />
                    </div>
                  )}
                  <div className="text-xs font-semibold tracking-wide uppercase pb-1 z-10">{author}</div>
                </div>
              </div>
            )}
            <div className="mt-3 text-[11px] font-mono text-slate-500">
              Full Wrap Canvas: {dims.fullWidthIn.toFixed(3)}&quot; × {dims.fullHeightIn.toFixed(3)}&quot; · Spine: {dims.spineWidthIn.toFixed(3)}&quot; ({dims.fullWidthPx300} × {dims.fullHeightPx300} px @ 300 DPI)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 26. KDP METADATA GENERATOR
// ============================================================================

export function KdpMetadataGeneratorTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [title, setTitle] = useState(studio.bookTitle || '');
  const [subtitle, setSubtitle] = useState(studio.subtitle || '');
  const [seriesName, setSeriesName] = useState(studio.seriesName || '');
  const [seriesNumber, setSeriesNumber] = useState('1');
  const [author, setAuthor] = useState(studio.author || '');
  const [contributor, setContributor] = useState('');
  const [genre, setGenre] = useState<string>(studio.genre || KDP_GENRE_PRESETS[0]);
  const [language, setLanguage] = useState('English');
  const [isbnOption, setIsbnOption] = useState<'kdp-free' | 'own-isbn' | 'low-content-no-isbn'>('kdp-free');
  const [ownIsbn, setOwnIsbn] = useState('');
  const [aiDisclosed, setAiDisclosed] = useState<'none' | 'assisted' | 'generated'>('none');
  const [description, setDescription] = useState(
    studio.description ||
      'Designed for clean everyday writing and creative relaxation, crafted with balanced spacing and print-ready layout margins.'
  );
  const [copied, setCopied] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const combinedTitleLen = (title + (subtitle ? `: ${subtitle}` : '')).length;

  const generateIdeaForGenre = () => {
    const idea = generateGenreMetadataTemplate(genre);
    setTitle(idea.title);
    setSubtitle(idea.subtitle);
    setDescription(idea.description);
    setSavedMsg(`Loaded template ideas for "${genre}" — customize before publishing.`);
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const buildPayload = () => ({
    title: title.trim(),
    subtitle: subtitle.trim(),
    series: seriesName.trim() ? { name: seriesName.trim(), volume: seriesNumber } : null,
    primaryAuthor: author.trim(),
    contributors: contributor.trim() ? [contributor.trim()] : [],
    genreCategory: genre,
    language,
    isbnSelection:
      isbnOption === 'own-isbn'
        ? `Publisher Supplied: ${ownIsbn || '[ENTER YOUR ISBN]'}`
        : isbnOption === 'kdp-free'
        ? 'Request Amazon KDP Free ISBN at upload'
        : 'Low-Content (No ISBN option on KDP)',
    aiDisclosure: aiDisclosed,
    description: description.trim(),
    generatedAt: new Date().toISOString(),
  });

  const saveToStudio = () => {
    updateStudioProject({
      bookTitle: title.trim() || studio.bookTitle,
      subtitle: subtitle.trim(),
      seriesName: seriesName.trim(),
      author: author.trim(),
      genre,
      description: description.trim(),
      metadataReady: Boolean(title.trim() && author.trim()),
    });
    setSavedMsg('Metadata saved to Studio Project for Description Formatter, Cover Designer & Checklist.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Organize Amazon KDP book setup fields and sync them cleanly to your Cover Designer, HTML Formatter, and Checklist.
        </p>
        <button
          type="button"
          onClick={generateIdeaForGenre}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-medium cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" /> Generate {genre.split(' ')[0]} Template Ideas
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="md-title" className={kdpLabelClass}>Book Title</label>
          <input id="md-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-sub" className={kdpLabelClass}>Subtitle</label>
          <input id="md-sub" type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-author" className={kdpLabelClass}>Primary Author</label>
          <input id="md-author" type="text" value={author} onChange={(e) => setAuthor(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-contrib" className={kdpLabelClass}>Illustrator / Editor (Optional)</label>
          <input id="md-contrib" type="text" value={contributor} onChange={(e) => setContributor(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-series" className={kdpLabelClass}>Series Name (Optional)</label>
          <input id="md-series" type="text" value={seriesName} onChange={(e) => setSeriesName(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-vol" className={kdpLabelClass}>Series Volume Number</label>
          <input id="md-vol" type="text" value={seriesNumber} onChange={(e) => setSeriesNumber(e.target.value)} className={kdpInputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-genre" className={kdpLabelClass}>Book Genre / Niche</label>
          <select id="md-genre" value={genre} onChange={(e) => setGenre(e.target.value)} className={kdpInputClass}>
            {KDP_GENRE_PRESETS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-lang" className={kdpLabelClass}>Primary Language</label>
          <input id="md-lang" type="text" value={language} onChange={(e) => setLanguage(e.target.value)} className={kdpInputClass} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="md-isbn" className={kdpLabelClass}>ISBN Strategy</label>
          <select id="md-isbn" value={isbnOption} onChange={(e) => setIsbnOption(e.target.value as 'kdp-free' | 'own-isbn' | 'low-content-no-isbn')} className={kdpInputClass}>
            <option value="kdp-free">Use Free KDP-Assigned ISBN During Upload</option>
            <option value="own-isbn">I Already Own an ISBN (Supply Custom ISBN)</option>
            <option value="low-content-no-isbn">Publish Low-Content Without ISBN (Paperback)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="md-ai" className={kdpLabelClass}>Amazon KDP AI-Generated Content Disclosure</label>
          <select id="md-ai" value={aiDisclosed} onChange={(e) => setAiDisclosed(e.target.value as 'none' | 'assisted' | 'generated')} className={kdpInputClass}>
            <option value="none">No AI-generated text, images, or translations</option>
            <option value="assisted">AI-assisted editing / brainstorming only</option>
            <option value="generated">Contains AI-generated text, images, or translations (must disclose)</option>
          </select>
        </div>
      </div>

      {isbnOption === 'own-isbn' && (
        <div className="max-w-sm space-y-1.5">
          <label htmlFor="md-own-isbn" className={kdpLabelClass}>Your Registered 13-Digit ISBN</label>
          <input id="md-own-isbn" type="text" placeholder="978-..." value={ownIsbn} onChange={(e) => setOwnIsbn(e.target.value)} className={`${kdpInputClass} font-mono`} />
        </div>
      )}

      {combinedTitleLen > KDP_CONSTANTS.maxTitleChars && (
        <KdpWarning>Combined Title + Subtitle is {combinedTitleLen} characters (KDP limit is {KDP_CONSTANTS.maxTitleChars} characters).</KdpWarning>
      )}

      <div className="space-y-1.5">
        <label htmlFor="md-desc" className={kdpLabelClass}>Plain-Text Listing Summary</label>
        <textarea id="md-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className={kdpTextareaClass} />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={saveToStudio}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-medium cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" /> Save to Studio Project
        </button>
        <button
          type="button"
          onClick={async () => {
            await copyToClipboard(JSON.stringify(buildPayload(), null, 2));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
        >
          <Copy className="w-4 h-4" /> {copied ? 'Copied JSON!' : 'Copy JSON'}
        </button>
        <button
          type="button"
          onClick={() => {
            saveToStudio();
            const p = buildPayload();
            const txt = `TITLE: ${p.title}\nSUBTITLE: ${p.subtitle}\nAUTHOR: ${p.primaryAuthor}\nGENRE: ${p.genreCategory}\nISBN: ${p.isbnSelection}\nAI DISCLOSURE: ${p.aiDisclosure}\n\nDESCRIPTION:\n${p.description}`;
            downloadTextFile('kdp-metadata.txt', txt);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export TXT
        </button>
        <button
          type="button"
          onClick={() => {
            saveToStudio();
            downloadTextFile('kdp-metadata.json', JSON.stringify(buildPayload(), null, 2), 'application/json');
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export JSON
        </button>
      </div>

      {savedMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{savedMsg}</p>}

      <KdpComplianceNotice>
        <p>You must supply your own legitimately purchased ISBN or select Amazon KDP&apos;s assigned ISBN during book setup. Never include keyword stuffing, misleading claims, or promotional prices inside Title or Subtitle fields.</p>
      </KdpComplianceNotice>

      <div className="flex flex-wrap gap-4">
        <KdpNextStepLink label="Format in Description Formatter" to="/tool/kdp-book-description-formatter" onSaveBeforeNavigate={saveToStudio} />
        <KdpNextStepLink label="Review in Publishing Checklist" to="/tool/kdp-publishing-checklist" onSaveBeforeNavigate={saveToStudio} />
      </div>
    </div>
  );
}

// ============================================================================
// 27. KDP BOOK DESCRIPTION FORMATTER
// ============================================================================

const SAMPLE_HTML_DESC = `<p><b>Relax, focus, and unwind with 50 original designs crafted for crisp coloring results.</b></p>
<p>Whether you enjoy colored pencils, gel pens, or fine-liners, every illustration sits on a clean single-sided layout with generous margins.</p>
<h4>Inside This Book:</h4>
<ul>
  <li>50 unique hand-composed illustrations</li>
  <li>Single-sided pages to reduce bleed-through</li>
  <li>Standard 8.5" x 11" format ideal for framing</li>
</ul>
<p><i>Scroll up and grab your copy today!</i></p>`;

export function KdpBookDescriptionFormatterTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [htmlSource, setHtmlSource] = useState(studio.descriptionHtml || SAMPLE_HTML_DESC);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');

  const charCount = htmlSource.length;
  const remaining = KDP_CONSTANTS.maxDescriptionChars - charCount;

  const insertTag = (snippet: string) => {
    setHtmlSource((prev) => `${prev ? `${prev}\n` : ''}${snippet}`);
  };

  const importFromMetadata = () => {
    const p = getStudioProject();
    if (!p.bookTitle && !p.description) {
      setNote('No summary found in Studio Metadata yet — fill KDP Metadata Generator first.');
      return;
    }
    const formatted = formatMetadataToKdpHtml(p.bookTitle, p.subtitle, p.description || '');
    setHtmlSource(formatted);
    updateStudioProject({ descriptionHtml: formatted });
    setNote('Imported title and listing summary from KDP Metadata Generator.');
    setTimeout(() => setNote(''), 3000);
  };

  const saveDescription = () => {
    updateStudioProject({ descriptionHtml: htmlSource });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => insertTag('<h4>Section Heading</h4>')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">+ Heading (&lt;h4&gt;)</button>
          <button type="button" onClick={() => insertTag('<p>Standard paragraph text.</p>')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">+ Paragraph (&lt;p&gt;)</button>
          <button type="button" onClick={() => insertTag('<p><b>Bold highlight sentence.</b></p>')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">+ Bold (&lt;b&gt;)</button>
          <button type="button" onClick={() => insertTag('<p><i>Italic emphasis text.</i></p>')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">+ Italic (&lt;i&gt;)</button>
          <button type="button" onClick={() => insertTag('<ul>\n  <li>Feature bullet one</li>\n  <li>Feature bullet two</li>\n</ul>')} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">+ Bullet List (&lt;ul&gt;)</button>
        </div>

        <button
          type="button"
          onClick={importFromMetadata}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-medium cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Import from Metadata Generator
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-mono">
            <label htmlFor="bd-src" className="font-sans font-semibold text-slate-700 dark:text-slate-300">KDP-Compatible HTML Source</label>
            <span className={remaining < 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
              {charCount} / {KDP_CONSTANTS.maxDescriptionChars} chars ({remaining >= 0 ? `${remaining} left` : `${Math.abs(remaining)} over`})
            </span>
          </div>
          <textarea
            id="bd-src"
            rows={13}
            value={htmlSource}
            onChange={(e) => {
              setHtmlSource(e.target.value);
              updateStudioProject({ descriptionHtml: e.target.value });
            }}
            className={`${kdpTextareaClass} font-mono text-xs`}
          />
          {remaining < 0 && <KdpWarning>Description exceeds Amazon KDP&apos;s 4,000-character limit by {Math.abs(remaining)} characters.</KdpWarning>}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Rendered Amazon Listing Preview</div>
          <div
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm text-slate-800 dark:text-slate-200 leading-relaxed min-h-[290px] [&_h4]:font-bold [&_h4]:text-base [&_h4]:mt-3 [&_h4]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_p]:mb-2"
            dangerouslySetInnerHTML={{ __html: sanitizeKdpPreviewHtml(htmlSource) }}
          />
        </div>
      </div>

      {note && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{note}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            saveDescription();
            await copyToClipboard(htmlSource);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium cursor-pointer"
        >
          <Copy className="w-4 h-4" /> {copied ? 'Copied HTML!' : 'Copy KDP HTML Description'}
        </button>
        <button
          type="button"
          onClick={() => {
            saveDescription();
            downloadTextFile('kdp-description.html', htmlSource, 'text/html');
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
        >
          <Download className="w-4 h-4" /> Download .html
        </button>
      </div>

      <KdpComplianceNotice>
        <p>Amazon KDP permits only basic structural HTML tags (&lt;b&gt;, &lt;strong&gt;, &lt;i&gt;, &lt;em&gt;, &lt;u&gt;, &lt;h4&gt;–&lt;h6&gt;, &lt;p&gt;, &lt;br&gt;, &lt;ul&gt;, &lt;ol&gt;, &lt;li&gt;) up to 4,000 characters. Scripts, links, images, and inline styles are stripped or rejected by KDP.</p>
      </KdpComplianceNotice>

      <div className="flex flex-wrap gap-4">
        <KdpNextStepLink label="Organize Backend Keywords" to="/tool/kdp-keyword-organizer" onSaveBeforeNavigate={saveDescription} />
        <KdpNextStepLink label="Open Publishing Checklist" to="/tool/kdp-publishing-checklist" onSaveBeforeNavigate={saveDescription} />
      </div>
    </div>
  );
}

// ============================================================================
// 28. KDP KEYWORD ORGANIZER
// ============================================================================

const DEFAULT_KEYWORD_SLOTS: KeywordSlotInput[] = [
  { phrase: 'mindfulness relaxation gift for adults', category: 'Audience / Gift' },
  { phrase: 'stress-relief creative geometric patterns', category: 'Theme' },
  { phrase: 'large print easy bold lines workbook', category: 'Format / Style' },
  { phrase: 'art therapy meditation sketchbook pages', category: 'Use Case' },
  { phrase: '', category: 'Niche Subtopic' },
  { phrase: '', category: 'Setting / Season' },
  { phrase: '', category: 'Extra Long-Tail' },
];

export function KdpKeywordOrganizerTool() {
  const studio = useMemo(() => getStudioProject(), []);
  const [slots, setSlots] = useState<KeywordSlotInput[]>(
    studio.keywords && studio.keywords.length === 7 ? studio.keywords : DEFAULT_KEYWORD_SLOTS
  );
  const [savedMsg, setSavedMsg] = useState('');

  const analysis = useMemo(() => analyzeKdpKeywords(slots), [slots]);

  const updateSlot = (idx: number, patch: Partial<KeywordSlotInput>) => {
    setSlots((prev) => {
      const next = prev.map((s, i) => (i === idx ? { ...s, ...patch } : s));
      updateStudioProject({ keywords: next, keywordsReady: next.some((s) => s.phrase.trim().length > 0) });
      return next;
    });
  };

  const saveToStudio = () => {
    updateStudioProject({
      keywords: slots,
      keywordsReady: slots.some((s) => s.phrase.trim().length > 0) && analysis.warnings.length === 0,
    });
    setSavedMsg('Keywords saved to Studio Project.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span>Unique non-repeated indexed words across all 7 slots: <strong className="font-mono text-slate-900 dark:text-white">{analysis.uniqueWordCount}</strong></span>
        <button
          type="button"
          onClick={saveToStudio}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-medium cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Save Keyword Plan to Studio
        </button>
      </div>

      <div className="space-y-3">
        {slots.map((slot, idx) => {
          const metric = analysis.slotMetrics[idx];
          return (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
              <div className="sm:col-span-2 text-xs font-mono font-semibold text-slate-500">
                Slot #{idx + 1} ({metric.chars}/50)
              </div>
              <div className="sm:col-span-7">
                <input
                  type="text"
                  maxLength={70}
                  placeholder={`Backend keyword phrase #${idx + 1}...`}
                  value={slot.phrase}
                  onChange={(e) => updateSlot(idx, { phrase: e.target.value })}
                  className={`${kdpInputClass} ${metric.overLimit ? 'border-rose-500 text-rose-700 dark:text-rose-300' : ''}`}
                />
              </div>
              <div className="sm:col-span-3">
                <input
                  type="text"
                  value={slot.category}
                  onChange={(e) => updateSlot(idx, { category: e.target.value })}
                  placeholder="Group / Intent"
                  className={kdpInputClass}
                />
              </div>
            </div>
          );
        })}
      </div>

      {analysis.warnings.map((w, i) => (
        <KdpWarning key={i}>{w}</KdpWarning>
      ))}

      {analysis.duplicates.length > 0 && (
        <KdpWarning>
          Repeated words detected across slots ({analysis.duplicates.join(', ')}). KDP indexes unique words across all 7 fields, so removing duplicates frees space for new terms.
        </KdpWarning>
      )}

      {savedMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{savedMsg}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            saveToStudio();
            downloadTextFile('kdp-keywords.txt', slots.map((s, i) => `Slot ${i + 1} [${s.category}]: ${s.phrase}`).join('\n'));
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-medium cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export Keyword List (.txt)
        </button>
        <button
          type="button"
          onClick={() => {
            saveToStudio();
            downloadTextFile('kdp-keywords.json', JSON.stringify(slots, null, 2), 'application/json');
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
        >
          <Download className="w-4 h-4" /> Export JSON
        </button>
      </div>

      <KdpComplianceNotice>
        <p>This organizer validates KDP character/byte limits, duplicate words, and prohibited marketing terms without fabricating unverified search volume numbers.</p>
      </KdpComplianceNotice>

      <KdpNextStepLink label="Proceed to Publishing Checklist" to="/tool/kdp-publishing-checklist" onSaveBeforeNavigate={saveToStudio} />
    </div>
  );
}

// ============================================================================
// 29. KDP PUBLISHING CHECKLIST
// ============================================================================

interface ChecklistItem {
  id: string;
  section: string;
  label: string;
  checked: boolean;
  linkTo?: string;
}

function buildSyncedChecklist(p: ReturnType<typeof getStudioProject>): ChecklistItem[] {
  const manual = p.checklistStates || {};
  return [
    {
      id: 'int-trim',
      section: 'Interior PDF',
      label: 'Trim size & margins configured for target book format and page count',
      checked: manual['int-trim'] ?? Boolean(p.trimWidthIn && p.pageCount >= 24),
      linkTo: '/tool/kdp-trim-size-calculator',
    },
    {
      id: 'int-preflight',
      section: 'Interior PDF',
      label: 'PDF Preflight passed with 0 critical size/font/page-count errors',
      checked: p.preflightSummary ? p.preflightSummary.errorCount === 0 : Boolean(manual['int-preflight']),
      linkTo: '/tool/kdp-pdf-preflight-checker',
    },
    {
      id: 'int-dpi',
      section: 'Interior PDF',
      label: 'All interior illustrations & covers verified ≥ 300 DPI',
      checked: Boolean(manual['int-dpi']),
      linkTo: '/tool/kdp-image-dpi-checker',
    },
    {
      id: 'cov-dims',
      section: 'Cover & Barcode',
      label: 'Cover dimensions & spine width matched to final interior page count',
      checked: manual['cov-dims'] ?? Boolean(p.coverReady || p.spineWidthIn > 0),
      linkTo: '/tool/kdp-cover-size-calculator',
    },
    {
      id: 'cov-barcode',
      section: 'Cover & Barcode',
      label: 'ISBN strategy confirmed (own ISBN or KDP free ISBN) & barcode zone kept clear',
      checked: Boolean(manual['cov-barcode']),
      linkTo: '/tool/kdp-cover-template-generator',
    },
    {
      id: 'cov-preview',
      section: 'Cover & Barcode',
      label: 'Cover & 2-page interior spreads visually reviewed in Book Previewer',
      checked: manual['cov-preview'] ?? Boolean(p.coverReady),
      linkTo: '/tool/kdp-book-previewer',
    },
    {
      id: 'meta-info',
      section: 'Metadata & SEO',
      label: 'Book title, subtitle, author, and KDP HTML description verified',
      checked: manual['meta-info'] ?? Boolean(p.metadataReady || (p.bookTitle && p.author)),
      linkTo: '/tool/kdp-metadata-generator',
    },
    {
      id: 'meta-kw',
      section: 'Metadata & SEO',
      label: '7 backend keyword slots reviewed for uniqueness & prohibited claims',
      checked: manual['meta-kw'] ?? Boolean(p.keywordsReady),
      linkTo: '/tool/kdp-keyword-organizer',
    },
    {
      id: 'legal-copy',
      section: 'Copyright & AI Disclosure',
      label: 'Confirmed rights/commercial licenses for all artwork, fonts, and content',
      checked: Boolean(manual['legal-copy']),
    },
    {
      id: 'legal-ai',
      section: 'Copyright & AI Disclosure',
      label: 'Prepared accurate response for Amazon KDP AI-generated content question',
      checked: Boolean(manual['legal-ai']),
      linkTo: '/tool/kdp-metadata-generator',
    },
    {
      id: 'price-royalty',
      section: 'Pricing & Upload',
      label: 'Minimum list price, printing cost, and net royalty verified',
      checked: p.royaltyVerified ? true : Boolean(manual['price-royalty']),
      linkTo: '/tool/amazon-kdp-royalty-calculator',
    },
  ];
}

export function KdpPublishingChecklistTool() {
  const [studio, setStudio] = useState(() => getStudioProject());
  const [items, setItems] = useState<ChecklistItem[]>(() => buildSyncedChecklist(getStudioProject()));
  const [syncNote, setSyncNote] = useState('');

  useEffect(() => {
    return subscribeStudioProject(() => {
      const latest = getStudioProject();
      setStudio(latest);
      setItems(buildSyncedChecklist(latest));
    });
  }, []);

  const persistManualStates = (updated: ChecklistItem[]) => {
    const map: Record<string, boolean> = {};
    updated.forEach((item) => {
      map[item.id] = item.checked;
    });
    updateStudioProject({ checklistStates: map });
  };

  const toggleItem = (id: string, checked: boolean) => {
    setItems((prev) => {
      const next = prev.map((x) => (x.id === id ? { ...x, checked } : x));
      persistManualStates(next);
      return next;
    });
  };

  const refreshStudio = () => {
    const p = getStudioProject();
    setStudio(p);
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === 'int-preflight' && p.preflightSummary) return { ...item, checked: p.preflightSummary.errorCount === 0 };
        if (item.id === 'cov-preview' && p.coverReady) return { ...item, checked: true };
        if (item.id === 'cov-dims' && (p.coverReady || p.spineWidthIn > 0)) return { ...item, checked: true };
        if (item.id === 'price-royalty' && p.royaltyVerified) return { ...item, checked: true };
        if (item.id === 'meta-info' && p.bookTitle && p.author) return { ...item, checked: true };
        if (item.id === 'meta-kw' && p.keywordsReady) return { ...item, checked: true };
        return item;
      })
    );
    setSyncNote('Synced latest status from Preflight Checker, Cover Designer, Metadata, Keywords & Royalty Calculator.');
    setTimeout(() => setSyncNote(''), 3500);
  };

  const resetChecklist = () => {
    updateStudioProject({ checklistStates: {} });
    setItems((prev) => prev.map((i) => ({ ...i, checked: false })));
    setSyncNote('Checklist reset.');
    setTimeout(() => setSyncNote(''), 2500);
  };

  const completedCount = items.filter((i) => i.checked).length;
  const pct = Math.round((completedCount / items.length) * 100);

  const exportMarkdownReport = () => {
    const md = [
      `# Amazon KDP Publishing Readiness Report`,
      `Book: ${studio.bookTitle} (${studio.format}, ${studio.trimWidthIn}" × ${studio.trimHeightIn}", ${studio.pageCount} pages)`,
      `Completion: ${completedCount}/${items.length} (${pct}%)`,
      studio.preflightSummary
        ? `Latest Preflight: ${studio.preflightSummary.filename} — ${studio.preflightSummary.errorCount} errors, ${studio.preflightSummary.warningCount} warnings`
        : 'Latest Preflight: Not run in Studio yet',
      studio.royaltyVerified
        ? `Royalty Check (${studio.royaltyVerified.marketplace}): List ${studio.royaltyVerified.listPrice} | Print ${studio.royaltyVerified.printingCost.toFixed(2)} | Net ${studio.royaltyVerified.netRoyalty.toFixed(2)}`
        : 'Royalty Check: Not saved yet',
      '',
      '## Checklist Items',
      ...items.map((i) => `- [${i.checked ? 'x' : ' '}] **${i.section}**: ${i.label}`),
    ].join('\n');
    downloadTextFile('kdp-publishing-checklist-report.md', md);
  };

  const exportJsonReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      completionPercent: pct,
      completedCount,
      totalCount: items.length,
      book: {
        title: studio.bookTitle,
        subtitle: studio.subtitle,
        author: studio.author,
        format: studio.format,
        trimWidthIn: studio.trimWidthIn,
        trimHeightIn: studio.trimHeightIn,
        pageCount: studio.pageCount,
        spineWidthIn: studio.spineWidthIn,
      },
      preflightSummary: studio.preflightSummary || null,
      royaltyVerified: studio.royaltyVerified || null,
      coverReady: Boolean(studio.coverReady),
      metadataReady: Boolean(studio.metadataReady),
      keywordsReady: Boolean(studio.keywordsReady),
      items,
    };
    downloadTextFile('kdp-publishing-checklist-report.json', JSON.stringify(report, null, 2), 'application/json');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Studio Project: {studio.bookTitle || 'Untitled Book'}
          </div>
          <div className="text-xs text-slate-500">
            {studio.format} · {studio.trimWidthIn}&quot; × {studio.trimHeightIn}&quot; · {studio.pageCount} pages · Spine {studio.spineWidthIn.toFixed(3)}&quot;
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={refreshStudio} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Sync Studio Tool Status
          </button>
          <button type="button" onClick={resetChecklist} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {syncNote && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{syncNote}</p>}

      <KdpStatGrid
        stats={[
          { label: 'Readiness Score', value: `${pct}% (${completedCount}/${items.length})`, highlight: true },
          { label: 'Preflight Status', value: studio.preflightSummary ? `${studio.preflightSummary.errorCount} err / ${studio.preflightSummary.warningCount} warn` : 'Not Run' },
          { label: 'Cover Design', value: studio.coverReady ? 'Ready in Studio' : 'Pending' },
          { label: 'Royalty Model', value: studio.royaltyVerified ? `Net ${studio.royaltyVerified.netRoyalty.toFixed(2)}` : 'Pending' },
        ]}
      />

      <div className="space-y-2.5">
        {items.map((item) => (
          <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
            <label className="flex items-start gap-3 cursor-pointer flex-1">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => toggleItem(item.id, e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-slate-900 dark:accent-blue-500 shrink-0"
              />
              <div>
                <span className="text-[11px] font-mono uppercase text-blue-600 dark:text-blue-400 font-semibold">{item.section}</span>
                <div className={`text-sm ${item.checked ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100 font-medium'}`}>
                  {item.label}
                </div>
              </div>
            </label>
            {item.linkTo && (
              <Link to={item.linkTo} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0">
                Open Tool →
              </Link>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={exportMarkdownReport} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer">
          <Download className="w-4 h-4" /> Export Checklist Report (.md)
        </button>
        <button type="button" onClick={exportJsonReport} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium cursor-pointer">
          <Download className="w-4 h-4" /> Export JSON Report
        </button>
      </div>

      <KdpComplianceNotice>
        <p>Completing this local checklist organizes your KDP files cleanly, but Amazon KDP always executes its own automated and manual compliance review during title submission.</p>
      </KdpComplianceNotice>
    </div>
  );
}
